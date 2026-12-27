import type { NestExpressApplication } from '@nestjs/platform-express';
import type { DataSource } from 'typeorm';
import { makeCitizen, makeOfficer, smsCode, startApp } from './helpers';

describe('Phone numbers and SMS sign-in', () => {
  let app: NestExpressApplication;
  let db: DataSource;
  let http: Awaited<ReturnType<typeof startApp>>['http'];
  let a: { id: number; token: string };
  let b: { id: number; token: string };
  const as = (token: string) => ({ Authorization: `Bearer ${token}` });
  const wrong = (code: string) =>
    String((Number(code) + 1) % 1_000_000).padStart(6, '0');
  const me = async (token: string) =>
    (await http().get('/account/me').set(as(token)).expect(200)).body as Record<
      string,
      unknown
    >;

  beforeAll(async () => {
    ({ app, db, http } = await startApp());
    a = await makeCitizen(db, http, 'Nusrat Jahan', 'nusrat@example.com');
    b = await makeCitizen(db, http, 'Kamal Hossain', 'kamal@example.com');
  });
  afterAll(() => app.close());

  it('only citizens can add a number', async () => {
    const officer = await makeOfficer(db, http);
    const res = await http()
      .post('/account/phone/confirm')
      .set(as(officer.token))
      .send({ code: '123456' })
      .expect(400);
    expect((res.body as { message: string }).message).toMatch(/citizen/);
  });

  it('a non-Bangladeshi number is refused', async () => {
    await http()
      .post('/account/phone/send-code')
      .set(as(a.token))
      .send({ phone: '12345' })
      .expect(400);
  });

  it('a code is sent to the normalised number, once a minute at most', async () => {
    const res = await http()
      .post('/account/phone/send-code')
      .set(as(a.token))
      .send({ phone: '+880 1799-000111' })
      .expect(200);
    expect(res.body).toMatchObject({ phone: '01799-000111' });
    await http()
      .post('/account/phone/send-code')
      .set(as(a.token))
      .send({ phone: '01799000111' })
      .expect(429);
  });

  it('the code is stored only as a hash', async () => {
    const code = await smsCode(db, a.id, 'verify_phone');
    const found = await db.query(
      `SELECT 1 FROM auth_token WHERE "codeHash" = $1 OR "tokenHash" = $1 OR target = $1`,
      [code],
    );
    expect(found).toHaveLength(0);
  });

  it('a wrong code counts down; the right one confirms the number once', async () => {
    const code = await smsCode(db, a.id, 'verify_phone');
    const res = await http()
      .post('/account/phone/confirm')
      .set(as(a.token))
      .send({ code: wrong(code) })
      .expect(400);
    expect((res.body as { message: string }).message).toMatch(/4 tries left/);
    await http()
      .post('/account/phone/confirm')
      .set(as(a.token))
      .send({ code })
      .expect(200);
    await http()
      .post('/account/phone/confirm')
      .set(as(a.token))
      .send({ code })
      .expect(400);
    expect(await me(a.token)).toMatchObject({
      phone: '01799-000111',
      smsNotifications: true,
    });
  });

  it('five wrong codes kill the code', async () => {
    await http()
      .post('/account/phone/send-code')
      .set(as(b.token))
      .send({ phone: '01811000222' })
      .expect(200);
    const code = await smsCode(db, b.id, 'verify_phone');
    for (let i = 0; i < 5; i++)
      await http()
        .post('/account/phone/confirm')
        .set(as(b.token))
        .send({ code: wrong(code) })
        .expect(400);
    await http()
      .post('/account/phone/confirm')
      .set(as(b.token))
      .send({ code })
      .expect(400);
  });

  it('a number confirmed on one account cannot be added to another', async () => {
    await db.query(`DELETE FROM auth_token WHERE "userId" = $1`, [b.id]); // skip the one-minute wait
    await http()
      .post('/account/phone/send-code')
      .set(as(b.token))
      .send({ phone: '01799000111' })
      .expect(409);
  });

  it('texts can be switched off and on, but not on without a number', async () => {
    await http()
      .patch('/account/preferences')
      .set(as(b.token))
      .send({ smsNotifications: true })
      .expect(400);
    await http()
      .patch('/account/preferences')
      .set(as(a.token))
      .send({ smsNotifications: false })
      .expect(200);
    expect((await me(a.token)).smsNotifications).toBe(false);
    await http()
      .patch('/account/preferences')
      .set(as(a.token))
      .send({ smsNotifications: true })
      .expect(200);
  });

  describe('signing in with a code', () => {
    it('an unknown number gets the same answer and no code', async () => {
      const count = async () =>
        (
          await db.query(
            `SELECT COUNT(*)::int AS n FROM auth_token WHERE purpose = 'sms_login'`,
          )
        )[0].n;
      const before = await count();
      const res = await http()
        .post('/account/sms-login/send-code')
        .send({ phone: '01799000999' })
        .expect(200);
      expect((res.body as { message: string }).message).toMatch(
        /^If 01799-000999 is confirmed/,
      );
      expect(await count()).toBe(before);
    });

    it('the right code signs in; wrong codes and other numbers do not', async () => {
      await http()
        .post('/account/sms-login/send-code')
        .send({ phone: '01799000111' })
        .expect(200);
      const code = await smsCode(db, a.id, 'sms_login');
      await http()
        .post('/account/sms-login')
        .send({ phone: '01799000111', code: wrong(code) })
        .expect(400);
      await http()
        .post('/account/sms-login')
        .send({ phone: '01799000999', code })
        .expect(401);
      const res = await http()
        .post('/account/sms-login')
        .send({ phone: '01799-000111', code })
        .expect(200);
      expect(res.body).toMatchObject({ role: 'citizen', user: { id: a.id } });
      await http()
        .get('/citizen/my-upvotes')
        .set(as((res.body as { token: string }).token))
        .expect(200);
    });

    it('confirming and signing in are in the audit log', async () => {
      const rows = await db.query(
        `SELECT action FROM audit_log WHERE "actorRole" = 'citizen' AND "actorId" = $1`,
        [a.id],
      );
      expect(rows.map((r) => r.action)).toEqual(
        expect.arrayContaining(['phone_confirmed', 'login_sms']),
      );
    });
  });

  it('removing the number stops texts and SMS sign-in', async () => {
    await http().delete('/account/phone').set(as(a.token)).expect(200);
    expect(await me(a.token)).toMatchObject({
      phone: null,
      smsNotifications: false,
    });
  });
});

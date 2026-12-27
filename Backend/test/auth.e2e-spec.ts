import type { NestExpressApplication } from '@nestjs/platform-express';
import type { DataSource } from 'typeorm';
import {
  makeCitizen,
  makeEngineer,
  makeOfficer,
  PASSWORD,
  startApp,
} from './helpers';

describe('Sign-in and access control', () => {
  let app: NestExpressApplication;
  let db: DataSource;
  let http: Awaited<ReturnType<typeof startApp>>['http'];

  beforeAll(async () => {
    ({ app, db, http } = await startApp());
  });
  afterAll(() => app.close());

  it('a citizen can register, then sign in', async () => {
    await http()
      .post('/citizen/register')
      .send({
        name: 'Nusrat Jahan',
        email: 'nusrat@example.com',
        password: PASSWORD,
      })
      .expect(201);
    const res = await http()
      .post('/citizen/login')
      .send({ email: 'nusrat@example.com', password: PASSWORD })
      .expect(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.citizen).toMatchObject({ email: 'nusrat@example.com' });
    expect(res.body.citizen.password).toBeUndefined();
  });

  it('the same email cannot register twice', async () => {
    await http()
      .post('/citizen/register')
      .send({
        name: 'Someone Else',
        email: 'nusrat@example.com',
        password: PASSWORD,
      })
      .expect(409);
  });

  it('weak passwords and bad emails are refused', async () => {
    await http()
      .post('/citizen/register')
      .send({ name: 'A B', email: 'not-an-email', password: PASSWORD })
      .expect(400);
    await http()
      .post('/citizen/register')
      .send({ name: 'A B', email: 'ab@example.com', password: '123' })
      .expect(400);
    await http()
      .post('/citizen/register')
      .send({ name: 'A B', email: 'ab@example.com', password: 'onlyletters' })
      .expect(400);
  });

  it('passwords are stored hashed', async () => {
    const [row] = await db.query(
      `SELECT password FROM citizen WHERE email = 'nusrat@example.com'`,
    );
    expect(row.password).not.toBe(PASSWORD);
    expect(row.password).toMatch(/^\$2[aby]\$/);
  });

  it('a wrong password is refused, and 5 in a row lock the account', async () => {
    for (let i = 0; i < 4; i++) {
      await http()
        .post('/citizen/login')
        .send({ email: 'nusrat@example.com', password: 'Wrong12345' })
        .expect(401);
    }
    // The 5th wrong password locks it
    await http()
      .post('/citizen/login')
      .send({ email: 'nusrat@example.com', password: 'Wrong12345' })
      .expect(429);
    // Locked: even the right password waits
    await http()
      .post('/citizen/login')
      .send({ email: 'nusrat@example.com', password: PASSWORD })
      .expect(429);
  });

  it('pages need a sign-in', async () => {
    await http().get('/account/me').expect(401);
    await http().get('/citizen/complaints/all').expect(401);
    await http()
      .get('/account/me')
      .set('Authorization', 'Bearer not-a-real-token')
      .expect(401);
  });

  it('each role only reaches its own pages', async () => {
    const citizen = await makeCitizen(
      db,
      http,
      'Kamal Hossain',
      'kamal@example.com',
    );
    const engineer = await makeEngineer(db, http);
    const officer = await makeOfficer(db, http);

    // Officer-only list
    await http()
      .get('/citizen/complaints/all')
      .set('Authorization', `Bearer ${officer.token}`)
      .expect(200);
    for (const token of [citizen.token, engineer.token]) {
      const res = await http()
        .get('/citizen/complaints/all')
        .set('Authorization', `Bearer ${token}`);
      expect([401, 403]).toContain(res.status);
    }
    // Officer-only list of every engineer job
    for (const token of [citizen.token, engineer.token]) {
      const res = await http()
        .get('/field-engineer/assignments/all')
        .set('Authorization', `Bearer ${token}`);
      expect([401, 403]).toContain(res.status);
    }
    // Engineer-only job page: not for citizens or officers
    for (const token of [citizen.token, officer.token]) {
      const res = await http()
        .get('/field-engineer/assignment/1')
        .set('Authorization', `Bearer ${token}`);
      expect([401, 403]).toContain(res.status);
    }
  });

  it('"sign out everywhere" ends every existing session', async () => {
    const citizen = await makeCitizen(
      db,
      http,
      'Shila Akter',
      'shila@example.com',
    );
    await http()
      .get('/account/me')
      .set('Authorization', `Bearer ${citizen.token}`)
      .expect(200);
    await http()
      .post('/account/sign-out-everywhere')
      .set('Authorization', `Bearer ${citizen.token}`)
      .expect(200);
    await http()
      .get('/account/me')
      .set('Authorization', `Bearer ${citizen.token}`)
      .expect(401);
  });

  it('forgot-password answers the same for unknown emails', async () => {
    const known = await http()
      .post('/account/forgot-password')
      .send({ role: 'citizen', email: 'kamal@example.com' })
      .expect(200);
    const unknown = await http()
      .post('/account/forgot-password')
      .send({ role: 'citizen', email: 'nobody@example.com' })
      .expect(200);
    expect(unknown.body.message).toBe(known.body.message);
  });

  it('the public config exposes no secrets', async () => {
    const res = await http().get('/account/config').expect(200);
    expect(Object.keys(res.body).sort()).toEqual([
      'aiEnabled',
      'emailEnabled',
      'emailVerificationRequired',
      'googleClientId',
      'smsEnabled',
    ]);
  });
});

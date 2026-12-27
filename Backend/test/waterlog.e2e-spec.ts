import type { NestExpressApplication } from '@nestjs/platform-express';
import type { DataSource } from 'typeorm';
import {
  makeCitizen,
  makeOfficer,
  MIRPUR_10,
  north,
  startApp,
} from './helpers';

type Spot = {
  id: number;
  depth: string;
  area: string | null;
  stillCount: number;
  expiresAt: string;
};

describe('Waterlogging map', () => {
  let app: NestExpressApplication;
  let db: DataSource;
  let http: Awaited<ReturnType<typeof startApp>>['http'];
  let a: { id: number; token: string };
  let b: { id: number; token: string };
  let officer: { id: number; token: string };
  const ids: Record<string, number> = {};
  const as = (token: string) => ({ Authorization: `Bearer ${token}` });
  const live = async () =>
    (await http().get('/waterlog').expect(200)).body as Spot[];
  const report = (
    token: string,
    at: { lat: number; lng: number },
    depth: string,
    area?: string,
  ) =>
    http()
      .post('/waterlog')
      .set(as(token))
      .send({ latitude: at.lat, longitude: at.lng, depth, area });

  beforeAll(async () => {
    ({ app, db, http } = await startApp());
    a = await makeCitizen(db, http, 'Nusrat Jahan', 'nusrat@example.com');
    b = await makeCitizen(db, http, 'Kamal Hossain', 'kamal@example.com');
    officer = await makeOfficer(db, http);
  });
  afterAll(() => app.close());

  it('anyone can look; reporting needs a sign-in', async () => {
    expect(await live()).toEqual([]);
    await http()
      .post('/waterlog')
      .send({
        latitude: MIRPUR_10.lat,
        longitude: MIRPUR_10.lng,
        depth: 'knee',
      })
      .expect(401);
  });

  it('bad depths and 0,0 locations are refused', async () => {
    await report(a.token, MIRPUR_10, 'neck').expect(400);
    await report(a.token, { lat: 0, lng: 0 }, 'knee').expect(400);
  });

  it('a report 20 m from a live spot updates it instead of adding a pin', async () => {
    const first = await report(
      a.token,
      MIRPUR_10,
      'knee',
      'Mirpur 10 roundabout',
    ).expect(201);
    ids.roundabout = (first.body as { id: number }).id;
    const second = await report(b.token, north(MIRPUR_10, 20), 'waist').expect(
      201,
    );
    expect(second.body).toMatchObject({ id: ids.roundabout, merged: true });
    const [spot] = await live();
    expect(spot).toMatchObject({
      depth: 'waist',
      stillCount: 2,
      area: 'Mirpur 10 roundabout',
    });
  });

  it('the live map shows no reporter details and lasts about 3 hours', async () => {
    const [spot] = await live();
    expect(spot).not.toHaveProperty('reporterId');
    expect(spot).not.toHaveProperty('reporterRole');
    const hours = (new Date(spot.expiresAt).getTime() - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(2.9);
    expect(hours).toBeLessThanOrEqual(3.01);
  });

  it('one citizen\'s "gone" is not enough; an officer\'s clears it', async () => {
    const res = await report(
      a.token,
      north(MIRPUR_10, 500),
      'ankle',
      'Section 6 lane',
    ).expect(201);
    ids.lane = (res.body as { id: number }).id;
    const vote = (token: string) =>
      http()
        .post(`/waterlog/${ids.lane}/vote`)
        .set(as(token))
        .send({ vote: 'gone' })
        .expect(200);
    expect((await vote(b.token)).body).toMatchObject({ cleared: false });
    expect((await vote(officer.token)).body).toMatchObject({ cleared: true });
    expect((await live()).map((s) => s.id)).not.toContain(ids.lane);
  });

  it('"still flooded" can change the depth', async () => {
    await http()
      .post(`/waterlog/${ids.roundabout}/vote`)
      .set(as(officer.token))
      .send({ vote: 'still', depth: 'knee' })
      .expect(200);
    expect((await live()).find((s) => s.id === ids.roundabout)?.depth).toBe(
      'knee',
    );
  });

  it('an expired spot disappears and cannot be voted on', async () => {
    await db.query(
      `UPDATE waterlog_report SET "expiresAt" = now() - interval '1 minute' WHERE id = $1`,
      [ids.roundabout],
    );
    expect(await live()).toEqual([]);
    await http()
      .post(`/waterlog/${ids.roundabout}/vote`)
      .set(as(a.token))
      .send({ vote: 'still' })
      .expect(404);
  });

  it('hotspots rank places by flooded days, grouping reports a few metres apart', async () => {
    for (const daysAgo of [3, 9]) {
      const at = north(MIRPUR_10, 40);
      await db.query(
        `INSERT INTO waterlog_report (latitude, longitude, depth, area, "reporterRole", "reporterId", "expiresAt", "clearedAt", "createdAt")
         VALUES ($1, $2, 'ankle', 'Mirpur 10 roundabout', 'citizen', $3, now() - make_interval(days => $4), now() - make_interval(days => $4), now() - make_interval(days => $4))`,
        [at.lat, at.lng, a.id, daysAgo],
      );
    }
    const res = await http().get('/waterlog/hotspots?days=30').expect(200);
    expect((res.body as unknown[])[0]).toMatchObject({
      area: 'Mirpur 10 roundabout',
      floodedDays: 3,
      worstDepth: 'knee',
    });
    await http().get('/waterlog/hotspots?days=0').expect(400);
  });
});

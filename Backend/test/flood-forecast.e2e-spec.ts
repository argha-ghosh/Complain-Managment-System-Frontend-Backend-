import type { NestExpressApplication } from '@nestjs/platform-express';
import type { DataSource } from 'typeorm';
import { SmsService } from '../src/account/sms.service';
import {
  FloodForecastService,
  type FloodOutlook,
} from '../src/waterlog/flood-forecast.service';
import { cellKey, RainService } from '../src/waterlog/rain.service';
import {
  KAWRAN_BAZAR,
  makeAdmin,
  makeCitizen,
  makeOfficer,
  MIRPUR_10,
  north,
  startApp,
} from './helpers';

const HOUR = 3_600_000;
type Person = { id: number; token: string };

describe('Flood early warning', () => {
  let app: NestExpressApplication;
  let db: DataSource;
  let http: Awaited<ReturnType<typeof startApp>>['http'];
  let floods: FloodForecastService;
  let near: Person;
  let far: Person;
  let officer: Person;
  let admin: Person;
  let sms: jest.SpyInstance;

  /** Fake rain everywhere: 12 mm before each past flood, and `next` mm in 5 hours' time. */
  const forecast = (next: number, chance = 90) => {
    const first = Math.floor(Date.now() / HOUR) * HOUR - 92 * 24 * HOUR;
    const start = Array.from({ length: 95 * 24 }, (_, i) => first + i * HOUR);
    const mm = start.map(() => 0);
    const nowAt = 92 * 24;
    for (const daysAgo of [5, 12, 20]) mm[nowAt - daysAgo * 24 - 3] = 12;
    mm[nowAt + 5] = next;
    const rain = { start, mm, chance: start.map(() => chance) };
    jest
      .spyOn(app.get(RainService), 'hourly')
      .mockImplementation((cells) =>
        Promise.resolve(
          new Map(cells.map((c) => [cellKey(c), { at: Date.now(), rain }])),
        ),
      );
  };
  const flood = (
    at: { lat: number; lng: number },
    daysAgo: number,
    citizenId: number,
    area: string | null,
  ) =>
    db.query(
      `INSERT INTO waterlog_report (latitude, longitude, depth, area, "reporterRole", "reporterId", "expiresAt", "createdAt")
       VALUES ($1, $2, 'knee', $3, 'citizen', $4, now() - make_interval(days => $5), now() - make_interval(days => $5))`,
      [at.lat, at.lng, area, citizenId, daysAgo],
    );
  const outlook = async () =>
    (await http().get('/waterlog/forecast').expect(200)).body as FloodOutlook;
  const warnings = (role: string, id: number) =>
    db.query<{ title: string; message: string; link: string }[]>(
      `SELECT title, message, link FROM notification
        WHERE "recipientRole" = $1 AND "recipientId" = $2 AND title LIKE 'Flood warning%'`,
      [role, id],
    );

  beforeAll(async () => {
    ({ app, db, http } = await startApp());
    floods = app.get(FloodForecastService);
    near = await makeCitizen(db, http, 'Nusrat Jahan', 'nusrat@example.com');
    far = await makeCitizen(db, http, 'Kamal Hossain', 'kamal@example.com');
    officer = await makeOfficer(db, http);
    admin = await makeAdmin(db, http);
    sms = jest.spyOn(app.get(SmsService), 'send');
    // Mirpur floods again and again; Kawran Bazar flooded once
    for (const daysAgo of [5, 12, 20])
      await flood(
        north(MIRPUR_10, daysAgo * 5),
        daysAgo,
        near.id,
        'Mirpur 10 roundabout',
      );
    await flood(KAWRAN_BAZAR, 12, far.id, 'Win big at prize.com');
  });
  afterAll(() => app.close());

  it('says so when there is no rain forecast', async () => {
    expect(await outlook()).toMatchObject({
      available: false,
      rain: null,
      areas: [],
    });
  });

  it('a dry day has no areas at risk and warns nobody', async () => {
    forecast(0);
    expect(await floods.warnPeople()).toBe(0);
    expect(await outlook()).toMatchObject({
      available: true,
      checked: 2,
      areas: [],
      rain: { totalMm: 0, peakMm: 0 },
    });
  });

  it("uses each area's own flood history, and shows no reporter details", async () => {
    forecast(13);
    await floods.refresh();
    const { areas } = await outlook();
    // 13 mm floods Mirpur (12 mm did before), and is close to the default for Kawran Bazar
    expect(areas.map((a) => [a.area, a.level, a.triggerMm, a.learned])).toEqual(
      [
        ['Mirpur 10 roundabout', 'likely', 12, true],
        ['Win big at prize.com', 'possible', 20, false],
      ],
    );
    expect(areas[0]).toMatchObject({ floodedDays: 3, rainMm: 13 });
    expect(JSON.stringify(areas)).not.toMatch(/reporter|floodTimes/);
  });

  it('warns staff and citizens near a likely area, once', async () => {
    forecast(40);
    expect(await floods.warnPeople()).toBe(1);
    for (const [role, id] of [
      ['citizen', near.id],
      ['zone_officer', officer.id],
      ['admin', admin.id],
    ] as const) {
      const got = await warnings(role, id);
      expect(got).toHaveLength(1);
      expect(got[0].message).toContain('Mirpur 10 roundabout');
      expect(got[0].message).toContain('40 mm');
      expect(got[0].link).toBe('/flooding?view=forecast');
    }
    // Their area flooded only once, so it is "possible" at most
    expect(await warnings('citizen', far.id)).toEqual([]);
    // Later checks the same day stay quiet
    expect(await floods.warnPeople()).toBe(0);
    expect(await warnings('citizen', near.id)).toHaveLength(1);
    // Warnings never use paid text messages
    expect(sms).not.toHaveBeenCalled();
  });

  it('two checks at the same moment send one warning', async () => {
    await db.query('DELETE FROM flood_alert');
    await db.query('DELETE FROM notification');
    const sent = await Promise.all([floods.warnPeople(), floods.warnPeople()]);
    expect(sent.sort()).toEqual([0, 1]);
    expect(await warnings('citizen', near.id)).toHaveLength(1);
  });

  it('text that is not a place name never reaches a notification', async () => {
    await flood(KAWRAN_BAZAR, 5, far.id, 'Win big at prize.com');
    expect(await floods.warnPeople()).toBe(1);
    const [w] = await warnings('citizen', far.id);
    expect(w.message).not.toContain('prize');
    expect(w.message).toContain('1 place marked on the map');
  });

  it('an unsure forecast does not alert anyone', async () => {
    await db.query('DELETE FROM flood_alert');
    forecast(40, 20);
    expect(await floods.warnPeople()).toBe(0);
  });
});

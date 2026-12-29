import type { NestExpressApplication } from '@nestjs/platform-express';
import type { DataSource } from 'typeorm';
import * as fs from 'fs';
import sharp from 'sharp';
import {
  KAWRAN_BAZAR,
  makeCitizen,
  makeEngineer,
  makeOfficer,
  MIRPUR_10,
  north,
  photo,
  startApp,
  submitReport,
} from './helpers';
import { storagePath } from '../src/common/storage';

type Report = {
  complaintId: number;
  duplicateOfId?: number | null;
  duplicateReason?: string | null;
};

describe('Reports: duplicates, proof of repair and reopening', () => {
  let app: NestExpressApplication;
  let db: DataSource;
  let http: Awaited<ReturnType<typeof startApp>>['http'];
  let a: { id: number; token: string };
  let b: { id: number; token: string };
  let officer: { id: number; token: string };
  let engineer: { id: number; token: string };
  const ids: Record<string, number> = {};
  const P: Buffer[] = [];

  const row = async (id: number) =>
    (
      await db.query(
        `SELECT * FROM citizen_complaint WHERE "complaintId" = $1`,
        [id],
      )
    )[0];
  const as = (token: string) => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    ({ app, db, http } = await startApp());
    a = await makeCitizen(db, http, 'Nusrat Jahan', 'nusrat@example.com');
    b = await makeCitizen(db, http, 'Kamal Hossain', 'kamal@example.com');
    officer = await makeOfficer(db, http);
    engineer = await makeEngineer(db, http);
    for (let i = 1; i <= 6; i++) P[i] = await photo(i);
  });
  afterAll(() => app.close());

  describe('duplicates', () => {
    it('a first report is not flagged', async () => {
      const res = await submitReport(
        http,
        a.token,
        'Deep pothole outside Mirpur 10 bus stop',
        P[1],
        MIRPUR_10,
      ).expect(201);
      const body = res.body as Report;
      expect(body.duplicateOfId ?? null).toBeNull();
      ids.first = body.complaintId;
    });

    it('the same photo, re-saved smaller and pinned 2 km away, is flagged by photo', async () => {
      const resaved = await sharp(P[1])
        .resize(800)
        .jpeg({ quality: 70 })
        .toBuffer();
      const res = await submitReport(
        http,
        b.token,
        'Big hole near the bus stand',
        resaved,
        north(MIRPUR_10, 2000),
      ).expect(201);
      expect(res.body).toMatchObject({
        duplicateOfId: ids.first,
        duplicateReason: 'photo',
      });
      ids.photoCopy = (res.body as Report).complaintId;
    });

    it('a different photo pinned 15 m away is flagged as nearby', async () => {
      const res = await submitReport(
        http,
        b.token,
        'Pothole on Mirpur road',
        P[2],
        north(MIRPUR_10, 15),
      ).expect(201);
      expect(res.body).toMatchObject({
        duplicateOfId: ids.first,
        duplicateReason: 'nearby',
      });
      ids.nearby = (res.body as Report).complaintId;
    });

    it('an unrelated report elsewhere is not flagged', async () => {
      const res = await submitReport(
        http,
        b.token,
        'Blocked drain in Kawran Bazar',
        P[3],
        KAWRAN_BAZAR,
        'Zone-3',
        'Ward-26',
      ).expect(201);
      expect((res.body as Report).duplicateOfId ?? null).toBeNull();
      ids.other = (res.body as Report).complaintId;
    });

    it('"nearby" lists close open reports, nearest first, with no personal data', async () => {
      const res = await http()
        .get(`/citizen/nearby?lat=${MIRPUR_10.lat}&lng=${MIRPUR_10.lng}`)
        .expect(200);
      const list = res.body as {
        complaintId: number;
        distanceMeters: number;
      }[];
      expect(list[0].complaintId).toBe(ids.first);
      expect(list.map((x) => x.complaintId)).toContain(ids.nearby);
      expect(list.map((x) => x.complaintId)).not.toContain(ids.other);
      expect(list[0]).not.toHaveProperty('citizen');
      expect(list[0]).not.toHaveProperty('citizenId');
    });

    it('citizens cannot join reports', async () => {
      const res = await http()
        .post(`/citizen/complaint/${ids.nearby}/merge`)
        .set(as(b.token))
        .send({ intoId: ids.first });
      expect([401, 403]).toContain(res.status);
    });

    it('an officer joins the copy into the original; its reporter becomes "me too"', async () => {
      await http()
        .post(`/citizen/complaint/${ids.photoCopy}/merge`)
        .set(as(officer.token))
        .send({ intoId: ids.first })
        .expect(200);
      expect(await row(ids.photoCopy)).toMatchObject({
        status: 'Rejected',
        mergedIntoId: ids.first,
      });
      const up = await db.query(
        `SELECT 1 FROM complaint_upvote WHERE "complaintId" = $1 AND "citizenId" = $2`,
        [ids.first, b.id],
      );
      expect(up).toHaveLength(1);
    });

    it('the original cannot be joined back into its copy', async () => {
      await http()
        .post(`/citizen/complaint/${ids.first}/merge`)
        .set(as(officer.token))
        .send({ intoId: ids.photoCopy })
        .expect(400);
    });

    it('an officer can clear a wrong duplicate flag', async () => {
      await http()
        .post(`/citizen/complaint/${ids.nearby}/not-duplicate`)
        .set(as(officer.token))
        .expect(200);
      expect((await row(ids.nearby)).duplicateOfId).toBeNull();
    });
  });

  describe('proof of repair', () => {
    const jobs: Record<string, number> = {};
    const resolve = (job: number) =>
      http()
        .patch(`/field-engineer/assignment/${job}/status`)
        .set(as(engineer.token))
        .send({ status: 'Resolved' });
    const upload = (
      job: number,
      image: Buffer,
      kind: string,
      at?: { lat: number; lng: number },
      source = 'device',
    ) => {
      const req = http()
        .post(`/field-engineer/assignment/${job}/photo`)
        .set(as(engineer.token))
        .attach('image', image, {
          filename: 'repair.jpg',
          contentType: 'image/jpeg',
        })
        .field('kind', kind);
      if (at)
        req
          .field('latitude', at.lat.toFixed(6))
          .field('longitude', at.lng.toFixed(6))
          .field('locationSource', source);
      return req;
    };
    const repairFiles = () => {
      const dir = storagePath('uploads/repairs');
      return fs.existsSync(dir) ? fs.readdirSync(dir).length : 0;
    };

    beforeAll(async () => {
      for (const [key, complaintId] of [
        ['first', ids.first],
        ['other', ids.other],
      ] as const) {
        const res = await http()
          .post('/field-engineer/assign')
          .set(as(officer.token))
          .send({
            complaintId,
            engineerId: engineer.id,
            notes: 'Fix and photograph',
          })
          .expect(201);
        jobs[key] = (res.body as { assignmentId: number }).assignmentId;
      }
    });

    it('a job cannot be resolved without an After photo', async () => {
      await resolve(jobs.first).expect(400);
    });

    it("the citizen's own photo is refused as proof, and not kept on disk", async () => {
      const before = repairFiles();
      await upload(jobs.first, P[1], 'after', MIRPUR_10).expect(400);
      expect(repairFiles()).toBe(before);
    });

    it('an After photo 500 m away is stored, but cannot close the job', async () => {
      const res = await upload(
        jobs.first,
        P[4],
        'after',
        north(MIRPUR_10, 500),
      ).expect(201);
      expect(
        (res.body as { distanceMeters: number }).distanceMeters,
      ).toBeGreaterThan(490);
      const r = await resolve(jobs.first).expect(400);
      expect((r.body as { message: string }).message).toMatch(/150 m/);
    });

    it('an After photo 20 m away closes it as "verified"', async () => {
      const res = await upload(
        jobs.first,
        P[5],
        'after',
        north(MIRPUR_10, 20),
        'photo',
      ).expect(201);
      expect(res.body).toMatchObject({ locationSource: 'photo' });
      await resolve(jobs.first).expect(200);
      expect(await row(ids.first)).toMatchObject({
        status: 'Resolved',
        repairProof: 'verified',
      });
    });

    it('the same After photo cannot be reused on another job', async () => {
      const res = await upload(jobs.other, P[5], 'after', KAWRAN_BAZAR).expect(
        400,
      );
      expect((res.body as { message: string }).message).toMatch(
        /already uploaded for job/,
      );
    });

    it('an officer closing a report without a photo is labelled as such', async () => {
      await http()
        .patch(`/citizen/complaint/status/${ids.other}`)
        .set(as(officer.token))
        .send({ status: 'Resolved' })
        .expect(200);
      expect((await row(ids.other)).repairProof).toBe('officer_closed');
    });

    describe('reopening', () => {
      const reopen = (token: string, reason: string) =>
        http()
          .post(`/citizen/complaint/${ids.first}/reopen`)
          .set(as(token))
          .send({ reason });

      it('only the reporter can reopen, and must say why', async () => {
        const res = await reopen(
          b.token,
          'Still broken, I walk here every day',
        );
        expect([403, 404]).toContain(res.status);
        await reopen(a.token, 'short').expect(400);
      });

      it('reopening puts it back In Progress at High priority and reopens the job', async () => {
        await reopen(
          a.token,
          'They filled it with loose gravel and it washed out after one night of rain.',
        ).expect(200);
        expect(await row(ids.first)).toMatchObject({
          status: 'In Progress',
          reopenCount: 1,
          priority: 'High',
          repairProof: null,
          resolvedAt: null,
        });
        const [job] = await db.query(
          `SELECT status FROM engineer_assignment WHERE "assignmentId" = $1`,
          [jobs.first],
        );
        expect(job.status).toBe('In Progress');
      });

      it('the old After photo no longer counts; a new one closes it again', async () => {
        const r = await resolve(jobs.first).expect(400);
        expect((r.body as { message: string }).message).toMatch(/reopened/i);
        await upload(jobs.first, P[6], 'after', north(MIRPUR_10, -10)).expect(
          201,
        );
        await resolve(jobs.first).expect(200);
      });

      it('no reopening after 7 days', async () => {
        await db.query(
          `UPDATE citizen_complaint SET "resolvedAt" = now() - interval '8 days' WHERE "complaintId" = $1`,
          [ids.first],
        );
        const r = await reopen(
          a.token,
          'It is broken again after a week of rain.',
        ).expect(400);
        expect((r.body as { message: string }).message).toMatch(/7 days/);
      });
    });

    it('the transparency page counts merged, reopened and verified repairs', async () => {
      const res = await http().get('/citizen/transparency').expect(200);
      expect(res.body).toMatchObject({
        merged: 1,
        reopened: 1,
        verifiedRate: 50,
      });
    });
  });
});

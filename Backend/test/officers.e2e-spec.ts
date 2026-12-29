import type { NestExpressApplication } from '@nestjs/platform-express';
import type { DataSource } from 'typeorm';
import {
  makeAdmin,
  makeCitizen,
  makeOfficer,
  MIRPUR_10,
  PASSWORD,
  photo,
  startApp,
  submitReport,
} from './helpers';
import { OtpService } from '../src/otp.service';
import { AccountService } from '../src/account/account.service';

describe('Zone officer accounts and citizens’ privacy', () => {
  let app: NestExpressApplication;
  let db: DataSource;
  let http: Awaited<ReturnType<typeof startApp>>['http'];
  let a: { id: number; token: string };
  let b: { id: number; token: string };
  let admin: { id: number; token: string };
  const as = (token: string) => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    ({ app, db, http } = await startApp());
    // Different ids for the admin and the officers, so a mix-up of the two would show
    await db.query(`SELECT setval('zone_officer_id_seq', 100)`);
    a = await makeOfficer(db, http, 'officer.a@gmail.com');
    b = await makeOfficer(db, http, 'officer.b@gmail.com');
    admin = await makeAdmin(db, http);
  });
  afterAll(() => app.close());

  describe('officer accounts', () => {
    const login = (email: string, password = PASSWORD) =>
      http().post('/auth/login').send({ email, password });

    it("an officer cannot change or delete a colleague's account", async () => {
      await http()
        .put(`/zone-officer/update/${b.id}`)
        .set(as(a.token))
        .send({ password: 'Hijacked123', email: 'attacker@gmail.com' })
        .expect(403);
      await http()
        .delete(`/zone-officer/delete-zone-officer/${b.id}`)
        .set(as(a.token))
        .expect(403);
      // Nothing changed: the colleague still signs in as before
      await login('officer.b@gmail.com').expect(201);
    });

    it('citizens and strangers cannot use these routes', async () => {
      const citizen = await makeCitizen(db, http, 'Rina', 'rina@example.com');
      await http().put(`/zone-officer/update/${b.id}`).send({}).expect(401);
      await http()
        .put(`/zone-officer/update/${b.id}`)
        .set(as(citizen.token))
        .send({ name: 'Hacked' })
        .expect(401);
    });

    it('an officer can edit their own account; an admin can edit any', async () => {
      await http()
        .put(`/zone-officer/update/${a.id}`)
        .set(as(a.token))
        .send({ name: 'Rafiq Hasan' })
        .expect(200);
      await http()
        .put(`/zone-officer/update/${b.id}`)
        .set(as(admin.token))
        .send({ name: 'Selina Rahman' })
        .expect(200);
      const rows = await db.query(
        `SELECT name FROM zone_officer WHERE id = ANY($1::int[]) ORDER BY id`,
        [[a.id, b.id]],
      );
      expect(rows).toEqual([
        { name: 'Rafiq Hasan' },
        { name: 'Selina Rahman' },
      ]);
    });

    it("officers do not see each other's NID; admins do", async () => {
      const list = await http()
        .get('/zone-officer/all')
        .set(as(a.token))
        .expect(200);
      expect(list.body).toHaveLength(2);
      expect(JSON.stringify(list.body)).not.toContain('1990123456');
      const other = await http()
        .get(`/zone-officer/${b.id}`)
        .set(as(a.token))
        .expect(200);
      expect(other.body).toEqual({
        id: b.id,
        name: 'Selina Rahman',
        email: 'officer.b@gmail.com',
      });
      const own = await http()
        .get(`/zone-officer/${a.id}`)
        .set(as(a.token))
        .expect(200);
      expect(own.body.nid).toBe('1990123456');
      const forAdmin = await http()
        .get(`/zone-officer/${b.id}`)
        .set(as(admin.token))
        .expect(200);
      expect(forAdmin.body.nid).toBe('1990123456');
    });

    it("a colleague's field reports and work details do not carry their NID", async () => {
      const created = await http()
        .post('/zone-officer/create-complaint')
        .set(as(b.token))
        .send({
          zoneName: 'Mirpur',
          areaName: 'Section Six',
          description: 'Broken slab',
        })
        .expect(201);
      await http()
        .post('/zone-officer/officer-profile/create')
        .set(as(b.token))
        .send({
          department: 'Roads',
          experienceYears: 4,
          joinDate: '2022-01-01',
        })
        .expect(201);
      const id = (created.body as { complaintId: number }).complaintId;
      const bodies: unknown[] = [created.body];
      for (const url of [
        `/zone-officer/complaint/${id}`,
        `/zone-officer/officer/${b.id}/complaints`,
        `/zone-officer/officer/${b.id}/profile`,
      ])
        bodies.push((await http().get(url).set(as(a.token)).expect(200)).body);
      for (const body of bodies) {
        expect(JSON.stringify(body)).toContain('officer.b@gmail.com');
        expect(JSON.stringify(body)).not.toContain('1990123456');
      }
    });

    describe('field reports belong to the officer who filed them', () => {
      const report = {
        zoneName: 'Uttara',
        areaName: 'Sector Four',
        description: 'Cracked culvert',
      };
      const file = (token: string, extra: object = {}) =>
        http()
          .post('/zone-officer/create-complaint')
          .set(as(token))
          .send({ ...report, ...extra });
      const row = async (id: number) =>
        (
          await db.query(`SELECT * FROM complaint WHERE "complaintId" = $1`, [
            id,
          ])
        )[0];
      let bReport: number;

      beforeAll(async () => {
        const res = await file(b.token).expect(201);
        bReport = (res.body as { complaintId: number }).complaintId;
      });

      it('a report is always filed under the signed-in officer', async () => {
        for (const extra of [
          {},
          { zoneOfficerId: b.id },
          { zoneOfficer: { id: b.id } },
        ]) {
          const res = await file(a.token, extra).expect(201);
          const saved = await row(
            (res.body as { complaintId: number }).complaintId,
          );
          expect(saved).toMatchObject({
            ...report,
            zoneOfficerId: a.id,
            status: 'Pending',
          });
        }
      });

      it("filing cannot overwrite a colleague's report", async () => {
        const before = await row(bReport);
        const res = await file(a.token, {
          complaintId: bReport,
          description: 'Overwritten',
        });
        expect((res.body as { complaintId?: number }).complaintId).not.toBe(
          bReport,
        );
        expect(await row(bReport)).toEqual(before);
      });

      it('incomplete or invalid reports are refused', async () => {
        await file(a.token, { zoneName: '' }).expect(400);
        await file(a.token, { description: '<b>hi</b>' }).expect(400);
      });

      it("a colleague's report can be viewed but not changed or deleted", async () => {
        const before = await row(bReport);
        await http()
          .get(`/zone-officer/complaint/${bReport}`)
          .set(as(a.token))
          .expect(200);
        const list = await http()
          .get(`/zone-officer/officer/${b.id}/complaints`)
          .set(as(a.token))
          .expect(200);
        expect(
          (list.body as { complaintId: number }[]).map((r) => r.complaintId),
        ).toContain(bReport);
        await http()
          .patch(`/zone-officer/update-complaint/${bReport}`)
          .set(as(a.token))
          .send({ status: 'Resolved' })
          .expect(403);
        await http()
          .delete(`/zone-officer/delete-complaint/${bReport}`)
          .set(as(a.token))
          .expect(403);
        expect(await row(bReport)).toEqual(before);
      });

      it('the officer who filed it can change and delete it', async () => {
        await http()
          .patch(`/zone-officer/update-complaint/${bReport}`)
          .set(as(b.token))
          .send({ status: 'Resolved' })
          .expect(200);
        expect((await row(bReport)).status).toBe('Resolved');
        await http()
          .delete(`/zone-officer/delete-complaint/${bReport}`)
          .set(as(b.token))
          .expect(200);
        expect(await row(bReport)).toBeUndefined();
        await http()
          .delete(`/zone-officer/delete-complaint/${bReport}`)
          .set(as(b.token))
          .expect(404);
      });
    });

    describe('sign-up needs an admin', () => {
      const email = 'new.officer@gmail.com';
      let id: number;

      it('a new officer is saved as pending and every admin is told', async () => {
        // The emailed code is covered by OtpService; here the address counts as verified
        jest
          .spyOn(app.get(OtpService, { strict: false }), 'consumeVerifiedEmail')
          .mockReturnValueOnce(true);
        const res = await http()
          .post('/zone-officer/create-ZoneOfficer')
          .send({
            name: 'New Officer',
            email,
            password: PASSWORD,
            nid: '1234567890',
            pendingApproval: false, // must be ignored
          })
          .expect(201);
        id = (res.body as { id: number }).id;
        const [row] = await db.query(
          `SELECT "pendingApproval" FROM zone_officer WHERE id = $1`,
          [id],
        );
        expect(row.pendingApproval).toBe(true);
        const notes = await db.query(
          `SELECT "recipientRole", "recipientId", link FROM notification WHERE title = 'Zone officer waiting for approval'`,
        );
        expect(notes).toEqual([
          {
            recipientRole: 'admin',
            recipientId: admin.id,
            link: '/admin/officers',
          },
        ]);
      });

      it('they cannot sign in with a password, and a wrong password reveals nothing', async () => {
        const res = await login(email).expect(403);
        expect(res.body.message).toMatch(/waiting for an admin/);
        expect(res.body.access_token).toBeUndefined();
        await login(email, 'Wrong12345').expect(401);
      });

      it('they cannot sign in with Google either', async () => {
        const account = app.get(AccountService, { strict: false });
        const google = {
          verifyIdToken: () =>
            Promise.resolve({
              getPayload: () => ({ sub: 'g-1', email, email_verified: true }),
            }),
        };
        const target = account as unknown as { google: unknown };
        const before = target.google;
        target.google = google;
        process.env.GOOGLE_CLIENT_ID = 'test-client';
        try {
          await expect(
            account.googleSignIn('zone_officer', 'credential'),
          ).rejects.toThrow(/waiting for an admin/);
        } finally {
          target.google = before;
          process.env.GOOGLE_CLIENT_ID = '';
        }
      });

      it('officers do not see the request, and cannot approve it', async () => {
        const list = await http()
          .get('/zone-officer/all')
          .set(as(a.token))
          .expect(200);
        expect((list.body as { id: number }[]).map((o) => o.id)).not.toContain(
          id,
        );
        await http().get(`/zone-officer/${id}`).set(as(a.token)).expect(404);
        await http()
          .patch(`/zone-officer/approve/${id}`)
          .set(as(a.token))
          .expect(401);
        await http().patch(`/zone-officer/approve/${id}`).expect(401);
      });

      it('a pending officer gets no notifications about citizen reports', async () => {
        const citizen = await makeCitizen(
          db,
          http,
          'Kamal Hossain',
          'kamal.pending@example.com',
        );
        await submitReport(
          http,
          citizen.token,
          'Broken road near the school',
          await photo(40),
          MIRPUR_10,
        ).expect(201);
        const rows = await db.query(
          `SELECT DISTINCT "recipientId" FROM notification WHERE "recipientRole" = 'zone_officer' ORDER BY 1`,
        );
        expect(rows.map((r) => r.recipientId)).toEqual([a.id, b.id]);
      });

      it('after an admin approves, they can sign in', async () => {
        const list = await http()
          .get('/zone-officer/all')
          .set(as(admin.token))
          .expect(200);
        expect(
          (list.body as { id: number; pendingApproval: boolean }[]).find(
            (o) => o.id === id,
          )?.pendingApproval,
        ).toBe(true);
        await http()
          .patch(`/zone-officer/approve/${id}`)
          .set(as(admin.token))
          .expect(200);
        const res = await login(email).expect(201);
        expect(res.body.access_token).toEqual(expect.any(String));
        await http()
          .patch('/zone-officer/approve/999999')
          .set(as(admin.token))
          .expect(404);
      });

      it('officers added by an admin can sign in straight away', async () => {
        await http()
          .post('/zone-officer/admin-create')
          .set(as(admin.token))
          .send({
            name: 'Added Officer',
            email: 'added.officer@gmail.com',
            password: PASSWORD,
            nid: '1234567890',
          })
          .expect(201);
        await login('added.officer@gmail.com').expect(201);
      });
    });
  });

  it("feedback on a report does not reveal the reporter's details", async () => {
    const reporter = await makeCitizen(
      db,
      http,
      'Nusrat Jahan',
      'nusrat.private@example.com',
    );
    await db.query(
      `UPDATE citizen SET phone = '01712345678', nid = '9876543210' WHERE id = $1`,
      [reporter.id],
    );
    const other = await makeCitizen(
      db,
      http,
      'Someone Else',
      'other@example.com',
    );
    const [report] = await db.query(
      `INSERT INTO citizen_complaint (title, description, corporation, zone, ward, status, "citizenId")
       VALUES ('Open manhole', 'Open manhole', 'Dhaka North City Corporation', 'Zone-2', 'Ward-6', 'Resolved', $1) RETURNING "complaintId"`,
      [reporter.id],
    );
    await db.query(
      `INSERT INTO feedback (rating, comment, "citizenId", "complaintId") VALUES (4, 'Good work', $1, $2)`,
      [reporter.id, report.complaintId],
    );
    const res = await http()
      .get(`/citizen/feedback/complaint/${report.complaintId}`)
      .set(as(other.token))
      .expect(200);
    expect(Object.keys(res.body).sort()).toEqual([
      'comment',
      'complaintId',
      'createdAt',
      'feedbackId',
      'rating',
    ]);
    expect(res.body).toMatchObject({ rating: 4, comment: 'Good work' });
  });
});

import type { NestExpressApplication } from '@nestjs/platform-express';
import type { DataSource } from 'typeorm';
import * as fs from 'fs';
import * as path from 'path';
import {
  makeAdmin,
  makeCitizen,
  makeOfficer,
  MIRPUR_10,
  photo,
  startApp,
  submitReport,
} from './helpers';
import { storagePath, storageRoot } from '../src/common/storage';
import { TEST_STORAGE_DIR } from './test-env';

describe('Uploaded files', () => {
  let app: NestExpressApplication;
  let db: DataSource;
  let http: Awaited<ReturnType<typeof startApp>>['http'];
  const as = (token: string) => ({ Authorization: `Bearer ${token}` });
  const scans = () => fs.readdirSync(storagePath('private/nid'));

  beforeAll(async () => {
    fs.rmSync(TEST_STORAGE_DIR, { recursive: true, force: true });
    ({ app, db, http } = await startApp());
  });
  afterAll(() => app.close());

  it('STORAGE_DIR holds both the photos and the ID scans', () => {
    expect(storageRoot()).toBe(TEST_STORAGE_DIR);
    for (const folder of [
      'uploads/complaints',
      'uploads/repairs',
      'private/nid',
    ])
      expect(fs.existsSync(path.join(TEST_STORAGE_DIR, folder))).toBe(true);
  });

  it('a complaint photo is saved there and anyone can open it', async () => {
    const citizen = await makeCitizen(db, http, 'Rina', 'rina@example.com');
    const image = await photo(1);
    const res = await submitReport(
      http,
      citizen.token,
      'Broken road',
      image,
      MIRPUR_10,
    );
    expect(res.status).toBe(201);
    const [saved] = fs.readdirSync(storagePath('uploads/complaints'));
    const [row] = await db.query<{ imageUrl: string }[]>(
      `SELECT "imageUrl" FROM citizen_complaint`,
    );
    // The address kept in the database does not depend on where the folder is
    expect(row.imageUrl).toBe(`uploads/complaints/${saved}`);
    await http()
      .get(`/complaints/${encodeURIComponent(saved)}`)
      .expect(200)
      .expect('Content-Type', /image/);
  });

  it('an ID scan is saved there, but only its owner can open it', async () => {
    const owner = await makeOfficer(db, http, 'officer.a@gmail.com');
    const colleague = await makeOfficer(db, http, 'officer.b@gmail.com');
    const admin = await makeAdmin(db, http);
    const upload = async (seed: number) =>
      http()
        .post('/zone-officer/upload-nid')
        .set(as(owner.token))
        .attach('image', await photo(seed), 'nid.jpg')
        .expect(201);

    await upload(2);
    const [first] = scans();
    expect(first).toMatch(new RegExp(`^${owner.id}-`));

    await http()
      .get('/zone-officer/nid-image')
      .set(as(owner.token))
      .expect(200)
      .expect('Content-Type', /image/);
    await http()
      .get('/zone-officer/nid-image')
      .set(as(colleague.token))
      .expect(404);
    for (const url of [
      `/${first}`,
      `/nid/${first}`,
      `/private/nid/${first}`,
      `/..%2fprivate%2fnid%2f${first}`,
      `/complaints/..%2f..%2fprivate%2fnid%2f${first}`,
    ]) {
      const res = await http().get(url);
      expect([400, 403, 404]).toContain(res.status);
    }
    const viaAdmin = await http()
      .get(`/admin/getimage/..%2fprivate%2fnid%2f${first}`)
      .set(as(admin.token));
    expect(viaAdmin.status).toBe(404);

    // A new scan replaces the old one
    await upload(3);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(scans()).toHaveLength(1);
    expect(scans()[0]).not.toBe(first);
  });
});

import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import sharp from 'sharp';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

export const PASSWORD = 'Review1234';
let passwordHash: string | null = null;

/** The whole backend, in-process, configured exactly like main.ts (no port needed). */
export async function startApp() {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({
    logger: ['error'],
  });
  configureApp(app);
  await app.init();
  const db = app.get(DataSource);
  await resetDb(db);
  return { app, db, http: () => request(app.getHttpServer()) };
}

/** Empties every table of the test database (never runs elsewhere: see test-env.ts). */
export async function resetDb(db: DataSource) {
  const name = (db.options as { database?: string }).database ?? '';
  if (!name.endsWith('_test')) throw new Error(`Not a test database: ${name}`);
  const tables = await db.query(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'migrations'`,
  );
  if (tables.length)
    await db.query(
      `TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(', ')} RESTART IDENTITY CASCADE`,
    );
}

async function hash() {
  passwordHash ??= await bcrypt.hash(PASSWORD, 4);
  return passwordHash;
}

type Http = () => ReturnType<typeof request>;

export async function makeCitizen(
  db: DataSource,
  http: Http,
  name: string,
  email: string,
) {
  const rows = await db.query(
    `INSERT INTO citizen (name, email, password, "emailVerified") VALUES ($1, $2, $3, true) RETURNING id`,
    [name, email, await hash()],
  );
  const res = await http()
    .post('/citizen/login')
    .send({ email, password: PASSWORD })
    .expect(201);
  return { id: rows[0].id, token: (res.body as { token: string }).token };
}

export async function makeOfficer(
  db: DataSource,
  http: Http,
  email = 'officer.test@gmail.com',
) {
  const rows = await db.query(
    `INSERT INTO zone_officer (name, email, password, nid) VALUES ('Rafiq Islam', $1, $2, '1990123456') RETURNING id`,
    [email, await hash()],
  );
  const res = await http()
    .post('/auth/login')
    .send({ email, password: PASSWORD });
  return {
    id: rows[0].id,
    token: (res.body as { access_token: string }).access_token,
  };
}

export async function makeEngineer(
  db: DataSource,
  http: Http,
  email = 'engineer@example.com',
) {
  const rows = await db.query(
    `INSERT INTO field_engineer (name, email, password, specialization) VALUES ('Tanvir Ahmed', $1, $2, 'Drainage') RETURNING id`,
    [email, await hash()],
  );
  const res = await http()
    .post('/field-engineer/login')
    .send({ email, password: PASSWORD });
  const body = res.body as { token?: string; access_token?: string };
  return { id: rows[0].id, token: body.token ?? body.access_token };
}

export async function makeAdmin(
  db: DataSource,
  http: Http,
  email = 'admin.test@citycorporation.bd',
) {
  const rows = await db.query(
    `INSERT INTO admin (name, email, password, gender, phone_number) VALUES ('Farhana Haque', $1, $2, 'female', '01700000000') RETURNING id`,
    [email, await hash()],
  );
  const res = await http()
    .post('/admin/signin')
    .send({ email, password: PASSWORD })
    .expect(201);
  return {
    id: rows[0].id,
    token: (res.body as { access_token: string }).access_token,
  };
}

/** A distinct photo for each seed: random coloured blocks (plain colours all hash alike). */
export async function photo(seed: number, width = 1200) {
  let x = seed * 9301 + 49297;
  const rnd = () => (x = (x * 9301 + 49297) % 233280) / 233280;
  const raw = Buffer.alloc(12 * 8 * 3);
  for (let i = 0; i < raw.length; i++) raw[i] = Math.floor(rnd() * 256);
  return sharp(raw, { raw: { width: 12, height: 8, channels: 3 } })
    .resize(width, Math.round((width * 2) / 3), { kernel: 'nearest' })
    .jpeg({ quality: 90 })
    .toBuffer();
}

/** A point `metres` north of `p`. */
export const north = (p: { lat: number; lng: number }, metres: number) => ({
  lat: p.lat + metres / 111_320,
  lng: p.lng,
});

export const MIRPUR_10 = { lat: 23.8069, lng: 90.3687 };
export const KAWRAN_BAZAR = { lat: 23.7509, lng: 90.3936 };

/** Submits a citizen report with a photo and a pin. */
export function submitReport(
  http: Http,
  token: string,
  title: string,
  image: Buffer,
  at: { lat: number; lng: number },
  zone = 'Zone-2',
  ward = 'Ward-6',
) {
  return http()
    .post('/citizen/complaint/submit')
    .set('Authorization', `Bearer ${token}`)
    .field('corporation', 'Dhaka North City Corporation')
    .field('zone', zone)
    .field('ward', ward)
    .field('title', title)
    .field('description', `${title}, please fix it soon.`)
    .field('latitude', at.lat.toFixed(6))
    .field('longitude', at.lng.toFixed(6))
    .attach('image', image, {
      filename: 'photo.jpg',
      contentType: 'image/jpeg',
    });
}

/** The 6-digit SMS code, recovered from its hash (tests only: texts are never sent). */
export async function smsCode(
  db: DataSource,
  citizenId: number,
  purpose: 'verify_phone' | 'sms_login',
) {
  const { createHash } = await import('crypto');
  const rows = await db.query(
    `SELECT id, "codeHash" FROM auth_token WHERE role = 'citizen' AND "userId" = $1 AND purpose = $2 AND "usedAt" IS NULL ORDER BY id DESC LIMIT 1`,
    [citizenId, purpose],
  );
  const row = rows[0];
  if (!row) throw new Error('No code was issued');
  for (let i = 0; i < 1_000_000; i++) {
    const code = String(i).padStart(6, '0');
    if (
      createHash('sha256').update(`${row.id}:${code}`).digest('hex') ===
      row.codeHash
    )
      return code;
  }
  throw new Error('Code not found');
}

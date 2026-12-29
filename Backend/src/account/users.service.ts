import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type { Role } from '../activity/notification.entity';

export const ROLES: Role[] = [
  'citizen',
  'zone_officer',
  'field_engineer',
  'admin',
];

export const ROLE_LABEL: Record<Role, string> = {
  citizen: 'Citizen',
  zone_officer: 'Zone officer',
  field_engineer: 'Field engineer',
  admin: 'Admin',
};

const TABLE: Record<Role, string> = {
  citizen: 'citizen',
  zone_officer: 'zone_officer',
  field_engineer: 'field_engineer',
  admin: 'admin',
};

/** Shown when an officer signs in before an admin has approved the account */
export const PENDING_OFFICER_MESSAGE =
  'Your account is waiting for an admin to approve it. You can sign in once it is approved.';

export type UserRecord = {
  role: Role;
  id: number;
  name: string;
  email: string;
  password?: string | null;
  emailVerified?: boolean;
  /** Zone officers only */
  pendingApproval?: boolean;
};

/** One place to look up users of any role (each role keeps its own table). */
@Injectable()
export class UsersService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  private columns(role: Role, withPassword: boolean) {
    const cols = ['id', 'name', 'email'];
    if (withPassword) cols.push('password');
    if (role === 'citizen') cols.push('"emailVerified"');
    if (role === 'zone_officer') cols.push('"pendingApproval"');
    return cols.join(', ');
  }

  async findByEmail(role: Role, email: string, withPassword = false) {
    const rows = await this.db.query<UserRecord[]>(
      `SELECT ${this.columns(role, withPassword)} FROM ${TABLE[role]} WHERE LOWER(email) = LOWER($1) LIMIT 1`,
      [email.trim()],
    );
    return rows[0] ? { ...rows[0], role } : null;
  }

  async findById(role: Role, id: number, withPassword = false) {
    const rows = await this.db.query<UserRecord[]>(
      `SELECT ${this.columns(role, withPassword)} FROM ${TABLE[role]} WHERE id = $1`,
      [id],
    );
    return rows[0] ? { ...rows[0], role } : null;
  }

  /** Name and email of many users at once, keyed "role:id". */
  async contacts(people: { role: Role; id: number }[]) {
    const out = new Map<string, { name: string; email: string }>();
    for (const role of ROLES) {
      const ids = [
        ...new Set(people.filter((p) => p.role === role).map((p) => p.id)),
      ];
      if (!ids.length) continue;
      const rows = await this.db.query<
        { id: number; name: string; email: string }[]
      >(
        `SELECT id, name, email FROM ${TABLE[role]} WHERE id = ANY($1::int[])`,
        [ids],
      );
      for (const r of rows)
        out.set(`${role}:${r.id}`, { name: r.name, email: r.email });
    }
    return out;
  }

  async setPasswordHash(role: Role, id: number, hash: string) {
    await this.db.query(
      `UPDATE ${TABLE[role]} SET password = $1 WHERE id = $2`,
      [hash, id],
    );
  }

  async markEmailVerified(citizenId: number) {
    await this.db.query(
      'UPDATE citizen SET "emailVerified" = true WHERE id = $1',
      [citizenId],
    );
  }

  async createGoogleCitizen(name: string, email: string): Promise<UserRecord> {
    const rows = await this.db.query<{ id: number }[]>(
      'INSERT INTO citizen (name, email, "emailVerified") VALUES ($1, $2, true) RETURNING id',
      [name, email.trim().toLowerCase()],
    );
    return {
      role: 'citizen',
      id: rows[0].id,
      name,
      email: email.trim().toLowerCase(),
      emailVerified: true,
    };
  }
}

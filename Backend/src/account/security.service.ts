import {
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AccountSettingsEntity } from './account-settings.entity';
import { AuditService } from './audit.service';
import { MailService, appUrl } from './mail.service';
import { currentRequest } from '../common/request-context';
import type { Role } from '../activity/notification.entity';
import { ROLE_LABEL, type UserRecord } from './users.service';

/** Wrong passwords in a row before the account is locked */
export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;

/** How long a "signed out everywhere" lookup is trusted before asking the database again */
const CACHE_MS = 30_000;

@Injectable()
export class SecurityService {
  private readonly revokedCache = new Map<
    string,
    { at: number; revokedAt: number | null }
  >();

  constructor(
    @InjectRepository(AccountSettingsEntity)
    private readonly settings: Repository<AccountSettingsEntity>,
    private readonly audit: AuditService,
    private readonly mail: MailService,
  ) {}

  /** The user's settings row, created on first use. */
  async settingsFor(
    role: Role,
    userId: number,
  ): Promise<AccountSettingsEntity> {
    const found = await this.settings.findOne({ where: { role, userId } });
    if (found) return found;
    await this.settings
      .createQueryBuilder()
      .insert()
      .values({ role, userId })
      .orIgnore()
      .execute();
    return this.settings.findOneOrFail({ where: { role, userId } });
  }

  async update(
    role: Role,
    userId: number,
    changes: Partial<AccountSettingsEntity>,
  ) {
    await this.settingsFor(role, userId);
    await this.settings.update({ role, userId }, changes);
  }

  // ── Sign-in attempts ───────────────────────────────────────────────────

  /** Throws 429 while the account is locked after too many wrong passwords. */
  async assertNotLocked(role: Role, userId: number) {
    const s = await this.settingsFor(role, userId);
    if (s.lockedUntil && s.lockedUntil.getTime() > Date.now()) {
      const minutes = Math.ceil(
        (s.lockedUntil.getTime() - Date.now()) / 60_000,
      );
      throw new HttpException(
        `Too many wrong passwords. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}, or reset your password.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async loginFailed(user: UserRecord) {
    const s = await this.settingsFor(user.role, user.id);
    const failed = s.failedLogins + 1;
    const lock = failed >= MAX_FAILED_LOGINS;
    await this.settings.update(
      { id: s.id },
      {
        failedLogins: lock ? 0 : failed,
        lockedUntil: lock
          ? new Date(Date.now() + LOCK_MINUTES * 60_000)
          : s.lockedUntil,
      },
    );
    await this.audit.record(
      'login_failed',
      { role: user.role, id: user.id, name: user.name },
      user.email,
    );
    if (lock) {
      await this.audit.record(
        'account_locked',
        { role: user.role, id: user.id, name: user.name },
        user.email,
        `${MAX_FAILED_LOGINS} wrong passwords; locked for ${LOCK_MINUTES} minutes`,
      );
      void this.mail.send(user.email, {
        subject: 'Your account was locked after several wrong passwords',
        title: 'We paused sign-ins to your account',
        paragraphs: [
          `Hello ${user.name},`,
          `Someone entered the wrong password for your ${ROLE_LABEL[user.role].toLowerCase()} account ${MAX_FAILED_LOGINS} times in a row${currentRequest().ip ? ` (from IP ${currentRequest().ip})` : ''}, so we paused sign-ins for ${LOCK_MINUTES} minutes.`,
          'If this was you, wait a little and try again. If it was not you, reset your password now.',
        ],
        button: {
          label: 'Reset my password',
          url: `${appUrl()}/forgot-password?role=${user.role}`,
        },
      });
      throw new HttpException(
        `Too many wrong passwords. Sign-in is paused for ${LOCK_MINUTES} minutes, or reset your password.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async loginSucceeded(
    user: UserRecord,
    method: 'password' | 'google' | 'sms' = 'password',
  ) {
    const s = await this.settingsFor(user.role, user.id);
    await this.settings.update(
      { id: s.id },
      {
        failedLogins: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
        lastLoginIp: currentRequest().ip ?? null,
      },
    );
    await this.audit.record(
      method === 'google'
        ? 'login_google'
        : method === 'sms'
          ? 'login_sms'
          : 'login',
      { role: user.role, id: user.id, name: user.name },
      user.email,
      currentRequest().userAgent,
    );
  }

  /** Clears a lock (after a password reset). */
  async unlock(role: Role, userId: number) {
    await this.update(role, userId, { failedLogins: 0, lockedUntil: null });
  }

  // ── Sessions ───────────────────────────────────────────────────────────

  /** Every token issued before now stops working. */
  async revokeSessions(role: Role, userId: number) {
    const now = new Date();
    await this.update(role, userId, { sessionsRevokedAt: now });
    this.revokedCache.set(`${role}:${userId}`, {
      at: Date.now(),
      revokedAt: now.getTime(),
    });
  }

  /** Rejects tokens issued before the user's last "sign out everywhere" or password reset. */
  async assertSessionValid(
    role: Role,
    userId: number,
    issuedAtSeconds?: number,
  ) {
    if (!issuedAtSeconds) return;
    const key = `${role}:${userId}`;
    let entry = this.revokedCache.get(key);
    if (!entry || Date.now() - entry.at > CACHE_MS) {
      const row = await this.settings.findOne({
        where: { role, userId },
        select: { id: true, sessionsRevokedAt: true },
      });
      entry = {
        at: Date.now(),
        revokedAt: row?.sessionsRevokedAt?.getTime() ?? null,
      };
      this.revokedCache.set(key, entry);
    }
    if (
      entry.revokedAt &&
      // Tokens carry whole seconds: one issued in the same second as the
      // sign-out is treated as older, so nothing survives "sign out everywhere"
      issuedAtSeconds <= Math.floor(entry.revokedAt / 1000)
    ) {
      throw new UnauthorizedException(
        'You were signed out. Please sign in again.',
      );
    }
  }

  /** Citizens among these people who want texts, keyed "citizen:id" → phone. */
  async smsTargets(
    people: { role: Role; id: number }[],
  ): Promise<Map<string, string>> {
    const ids = people.filter((p) => p.role === 'citizen').map((p) => p.id);
    if (!ids.length) return new Map();
    const rows = await this.settings
      .createQueryBuilder('s')
      .select(['s.userId', 's.phone'])
      .where("s.role = 'citizen'")
      .andWhere('s.userId IN (:...ids)', { ids })
      .andWhere('s.smsNotifications = true')
      .andWhere('s.phone IS NOT NULL')
      .getMany();
    return new Map(rows.map((r) => [`citizen:${r.userId}`, r.phone]));
  }

  /** The citizen whose confirmed number this is, if any. */
  async citizenByPhone(phone: string): Promise<number | null> {
    const row = await this.settings.findOne({
      where: { role: 'citizen', phone },
      select: { userId: true },
    });
    return row?.userId ?? null;
  }

  /** Users who switched off email notifications, keyed "role:id". */
  async emailOptOuts(
    people: { role: Role; id: number }[],
  ): Promise<Set<string>> {
    if (!people.length) return new Set();
    const rows = await this.settings.find({
      where: { emailNotifications: false },
      select: { role: true, userId: true },
    });
    return new Set(rows.map((r) => `${r.role}:${r.userId}`));
  }
}

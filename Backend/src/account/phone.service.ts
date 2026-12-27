import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, MoreThan, Repository } from 'typeorm';
import { createHash, randomBytes, randomInt } from 'crypto';
import { AuthTokenEntity } from './auth-token.entity';
import { SecurityService } from './security.service';
import { AuditService } from './audit.service';
import { UsersService } from './users.service';
import { issueSessionToken } from './session-tokens';
import {
  SmsService,
  formatPhone,
  maskPhone,
  normalizeBdPhone,
} from './sms.service';
import type { Actor } from '../activity/any-user.guard';

const CODE_MINUTES = 10;
/** Wrong guesses before a code stops working */
const MAX_ATTEMPTS = 5;
/** Wait between two codes for the same person */
const RESEND_SECONDS = 60;
/** Codes per person per hour */
const HOURLY_LIMIT = 5;

type CodePurpose = 'verify_phone' | 'sms_login';

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/**
 * Mobile numbers for citizens: confirming a number with a 6-digit code,
 * signing in with a code instead of a password, and SMS status updates.
 */
@Injectable()
export class PhoneService {
  constructor(
    @InjectRepository(AuthTokenEntity)
    private readonly tokens: Repository<AuthTokenEntity>,
    @InjectDataSource() private readonly db: DataSource,
    private readonly sms: SmsService,
    private readonly security: SecurityService,
    private readonly audit: AuditService,
    private readonly users: UsersService,
  ) {}

  private requireSms() {
    if (!this.sms.enabled)
      throw new ServiceUnavailableException(
        'Text messages are not set up on this server yet.',
      );
  }

  private parse(phone: string): string {
    const normalized = normalizeBdPhone(phone);
    if (!normalized)
      throw new BadRequestException(
        'Enter a Bangladeshi mobile number, e.g. 01712-345678.',
      );
    return normalized;
  }

  /** Makes and texts a new code; older unused codes for the same purpose stop working. */
  private async issueCode(
    purpose: CodePurpose,
    citizenId: number,
    phone: string,
  ) {
    const recent = await this.tokens.find({
      where: {
        purpose,
        role: 'citizen',
        userId: citizenId,
        createdAt: MoreThan(new Date(Date.now() - 3_600_000)),
      },
      order: { createdAt: 'DESC' },
    });
    const last = recent[0];
    if (last && Date.now() - last.createdAt.getTime() < RESEND_SECONDS * 1000) {
      const wait = Math.ceil(
        RESEND_SECONDS - (Date.now() - last.createdAt.getTime()) / 1000,
      );
      throw new HttpException(
        `Please wait ${wait} seconds before asking for another code.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (recent.length >= HOURLY_LIMIT) {
      throw new HttpException(
        'Too many codes asked for. Please try again in an hour.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    await this.tokens.update(
      { purpose, role: 'citizen', userId: citizenId, usedAt: IsNull() },
      { usedAt: new Date() },
    );
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const row = await this.tokens.save(
      this.tokens.create({
        purpose,
        role: 'citizen',
        userId: citizenId,
        // Unique placeholder; the code is checked through codeHash
        tokenHash: sha256(randomBytes(32).toString('hex')),
        target: phone,
        expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000),
      }),
    );
    await this.tokens.update(
      { id: row.id },
      { codeHash: sha256(`${row.id}:${code}`) },
    );
    const what = purpose === 'sms_login' ? 'sign-in' : 'confirmation';
    await this.sms.send(
      phone,
      `${code} is your Dhaka Road & Drainage ${what} code. It expires in ${CODE_MINUTES} minutes. Never share it with anyone.`,
    );
  }

  /** Uses up the newest code if it matches; counts wrong guesses. */
  private async checkCode(
    purpose: CodePurpose,
    citizenId: number,
    code: string,
  ): Promise<AuthTokenEntity> {
    const row = await this.tokens.findOne({
      where: {
        purpose,
        role: 'citizen',
        userId: citizenId,
        usedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
      order: { createdAt: 'DESC' },
    });
    const clean = (code ?? '').replace(/\D/g, '');
    if (!row || row.attempts >= MAX_ATTEMPTS) {
      throw new BadRequestException(
        'This code has expired. Ask for a new one.',
      );
    }
    if (!row.codeHash || sha256(`${row.id}:${clean}`) !== row.codeHash) {
      const attempts = row.attempts + 1;
      await this.tokens.update(
        { id: row.id },
        {
          attempts,
          ...(attempts >= MAX_ATTEMPTS ? { usedAt: new Date() } : {}),
        },
      );
      const left = MAX_ATTEMPTS - attempts;
      throw new BadRequestException(
        left > 0
          ? `That code is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.`
          : 'Too many wrong codes. Ask for a new one.',
      );
    }
    await this.tokens.update({ id: row.id }, { usedAt: new Date() });
    return row;
  }

  private onlyCitizens(actor: Actor) {
    if (actor.role !== 'citizen')
      throw new BadRequestException(
        'Text message updates are for citizen accounts.',
      );
  }

  // ── Confirming a number (signed in) ────────────────────────────────────

  async sendVerifyCode(actor: Actor, rawPhone: string) {
    this.onlyCitizens(actor);
    this.requireSms();
    const phone = this.parse(rawPhone);
    const owner = await this.security.citizenByPhone(phone);
    if (owner != null && owner !== actor.id) {
      throw new ConflictException(
        'This number is already confirmed on another account.',
      );
    }
    await this.issueCode('verify_phone', actor.id, phone);
    return {
      message: `We sent a 6-digit code to ${formatPhone(phone)}.`,
      phone: formatPhone(phone),
    };
  }

  async confirmPhone(actor: Actor, code: string) {
    this.onlyCitizens(actor);
    const row = await this.checkCode('verify_phone', actor.id, code);
    const phone = row.target;
    const owner = await this.security.citizenByPhone(phone);
    if (owner != null && owner !== actor.id) {
      throw new ConflictException(
        'This number was confirmed on another account in the meantime.',
      );
    }
    await this.security.update('citizen', actor.id, {
      phone,
      phoneVerifiedAt: new Date(),
      smsNotifications: true,
    });
    // Keep the profile's contact number in step
    await this.db.query('UPDATE citizen SET phone = $1 WHERE id = $2', [
      `0${phone.slice(3)}`,
      actor.id,
    ]);
    await this.audit.record(
      'phone_confirmed',
      { role: 'citizen', id: actor.id },
      maskPhone(phone),
    );
    return {
      message: 'Number confirmed. You will get updates by text message.',
      phone: formatPhone(phone),
    };
  }

  async removePhone(actor: Actor) {
    this.onlyCitizens(actor);
    await this.security.update('citizen', actor.id, {
      phone: null,
      phoneVerifiedAt: null,
      smsNotifications: false,
    });
    await this.audit.record('phone_removed', { role: 'citizen', id: actor.id });
    return { message: 'Number removed. No more text messages.' };
  }

  async setSmsNotifications(actor: Actor, on: boolean) {
    this.onlyCitizens(actor);
    const s = await this.security.settingsFor('citizen', actor.id);
    if (on && !s.phone)
      throw new BadRequestException('Confirm a mobile number first.');
    await this.security.update('citizen', actor.id, { smsNotifications: on });
    await this.audit.record(
      on ? 'sms_notifications_on' : 'sms_notifications_off',
      {
        role: 'citizen',
        id: actor.id,
      },
    );
    return { smsNotifications: on };
  }

  // ── Signing in with a code ─────────────────────────────────────────────

  /** Same answer whether or not the number has an account. */
  async sendLoginCode(rawPhone: string) {
    this.requireSms();
    const phone = this.parse(rawPhone);
    const citizenId = await this.security.citizenByPhone(phone);
    const answer = {
      message: `If ${formatPhone(phone)} is confirmed on a citizen account, a 6-digit code is on its way.`,
    };
    if (citizenId == null) return answer;
    await this.security.assertNotLocked('citizen', citizenId);
    await this.issueCode('sms_login', citizenId, phone);
    return answer;
  }

  async loginWithCode(rawPhone: string, code: string) {
    const phone = this.parse(rawPhone);
    const citizenId = await this.security.citizenByPhone(phone);
    if (citizenId == null)
      throw new UnauthorizedException(
        'That code is not right. Ask for a new one.',
      );
    await this.security.assertNotLocked('citizen', citizenId);
    const user = await this.users.findById('citizen', citizenId);
    if (!user) throw new UnauthorizedException('Account not found.');
    try {
      await this.checkCode('sms_login', citizenId, code);
    } catch (err) {
      await this.security.loginFailed(user);
      throw err;
    }
    await this.security.loginSucceeded(user, 'sms');
    return {
      token: issueSessionToken('citizen', user),
      role: 'citizen' as const,
      user: { id: user.id, name: user.name, email: user.email },
    };
  }
}

import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { createHash, randomBytes } from 'crypto';
import * as bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { AuthTokenEntity, type TokenPurpose } from './auth-token.entity';
import { MailService, appUrl } from './mail.service';
import { SecurityService } from './security.service';
import { AuditService } from './audit.service';
import {
  PENDING_OFFICER_MESSAGE,
  ROLE_LABEL,
  UsersService,
  type UserRecord,
} from './users.service';
import { issueSessionToken } from './session-tokens';
import { SmsService, formatPhone } from './sms.service';
import type { Role } from '../activity/notification.entity';
import type { Actor } from '../activity/any-user.guard';

const RESET_MINUTES = 30;
const VERIFY_HOURS = 48;

const hash = (token: string) =>
  createHash('sha256').update(token).digest('hex');

@Injectable()
export class AccountService {
  private readonly logger = new Logger('Account');
  private readonly google: OAuth2Client | null;

  constructor(
    @InjectRepository(AuthTokenEntity)
    private readonly tokens: Repository<AuthTokenEntity>,
    private readonly users: UsersService,
    private readonly mail: MailService,
    private readonly security: SecurityService,
    private readonly audit: AuditService,
    private readonly sms: SmsService,
  ) {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    this.google = clientId ? new OAuth2Client(clientId) : null;
  }

  /** Public settings the frontend needs (no secrets). */
  publicConfig() {
    return {
      googleClientId: process.env.GOOGLE_CLIENT_ID?.trim() || null,
      emailEnabled: this.mail.enabled,
      smsEnabled: this.sms.enabled,
      emailVerificationRequired: this.verificationRequired(),
      aiEnabled:
        !!process.env.ANTHROPIC_API_KEY?.trim() &&
        process.env.AI_ENABLED !== 'false',
    };
  }

  /** Citizens must confirm their email before reporting — only when emails can actually be sent. */
  verificationRequired(): boolean {
    return (
      this.mail.enabled && process.env.REQUIRE_EMAIL_VERIFICATION !== 'false'
    );
  }

  // ── One-time email links ───────────────────────────────────────────────

  private async createToken(
    purpose: TokenPurpose,
    user: UserRecord,
    ttlMs: number,
  ) {
    // Older unused links for the same purpose stop working
    await this.tokens.update(
      { purpose, role: user.role, userId: user.id, usedAt: IsNull() },
      { usedAt: new Date() },
    );
    const token = randomBytes(32).toString('base64url');
    await this.tokens.insert({
      purpose,
      role: user.role,
      userId: user.id,
      tokenHash: hash(token),
      expiresAt: new Date(Date.now() + ttlMs),
    });
    return token;
  }

  private async consumeToken(purpose: TokenPurpose, token: string) {
    const row = await this.tokens.findOne({
      where: {
        purpose,
        tokenHash: hash(token || ''),
        usedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
    });
    if (!row) {
      throw new BadRequestException(
        purpose === 'reset_password'
          ? 'This reset link is invalid or has expired. Ask for a new one.'
          : 'This confirmation link is invalid or has expired. Ask for a new one from your dashboard.',
      );
    }
    await this.tokens.update({ id: row.id }, { usedAt: new Date() });
    return row;
  }

  // ── Forgot / reset password ────────────────────────────────────────────

  /** Always answers the same way, so it can't be used to find out who has an account. */
  async forgotPassword(role: Role, email: string) {
    const user = await this.users.findByEmail(role, email);
    if (user) {
      const token = await this.createToken(
        'reset_password',
        user,
        RESET_MINUTES * 60_000,
      );
      await this.audit.record(
        'password_reset_requested',
        { role, id: user.id, name: user.name },
        user.email,
      );
      void this.mail.send(user.email, {
        subject: 'Reset your password',
        title: 'Reset your password',
        paragraphs: [
          `Hello ${user.name},`,
          `We received a request to reset the password of your ${ROLE_LABEL[role].toLowerCase()} account. The link below works once and expires in ${RESET_MINUTES} minutes.`,
          "If you didn't ask for this, you can ignore this email — your password stays the same.",
        ],
        button: {
          label: 'Choose a new password',
          url: `${appUrl()}/reset-password?token=${token}`,
        },
      });
    }
    return {
      message: `If an account with that email exists, we've sent a reset link. It expires in ${RESET_MINUTES} minutes.`,
    };
  }

  async resetPassword(token: string, password: string) {
    const row = await this.consumeToken('reset_password', token);
    const user = await this.users.findById(row.role, row.userId);
    if (!user) throw new NotFoundException('This account no longer exists');
    await this.users.setPasswordHash(
      row.role,
      row.userId,
      await bcrypt.hash(password, 10),
    );
    await this.security.unlock(row.role, row.userId);
    // A new password signs out every device that used the old one
    await this.security.revokeSessions(row.role, row.userId);
    // Following the link proves the citizen owns the address
    if (row.role === 'citizen') await this.users.markEmailVerified(row.userId);
    await this.audit.record(
      'password_reset',
      { role: row.role, id: user.id, name: user.name },
      user.email,
    );
    void this.mail.send(user.email, {
      subject: 'Your password was changed',
      title: 'Your password was changed',
      paragraphs: [
        `Hello ${user.name},`,
        'The password of your account was just changed, and every device was signed out.',
        "If this wasn't you, reset your password again right away and tell your city corporation admin.",
      ],
    });
    return {
      message: 'Password updated. Sign in with your new password.',
      role: row.role,
    };
  }

  async changePassword(
    actor: Actor,
    current: string | undefined,
    next: string,
  ) {
    const user = await this.users.findById(actor.role, actor.id, true);
    if (!user) throw new NotFoundException('Account not found');
    if (user.password) {
      if (!current || !(await bcrypt.compare(current, user.password))) {
        throw new BadRequestException('Your current password is not correct.');
      }
    }
    await this.users.setPasswordHash(
      actor.role,
      actor.id,
      await bcrypt.hash(next, 10),
    );
    await this.audit.record(
      'password_changed',
      { role: actor.role, id: actor.id, name: user.name },
      user.email,
    );
    return {
      message: user.password
        ? 'Password changed.'
        : 'Password set. You can now also sign in with it.',
    };
  }

  // ── Email verification (citizens) ──────────────────────────────────────

  async sendVerification(user: UserRecord) {
    if (user.role !== 'citizen' || user.emailVerified) return false;
    const token = await this.createToken(
      'verify_email',
      user,
      VERIFY_HOURS * 3_600_000,
    );
    return this.mail.send(user.email, {
      subject: 'Confirm your email address',
      title: 'Confirm your email to start reporting',
      paragraphs: [
        `Welcome, ${user.name}!`,
        'Please confirm this is your email address. After that you can report road and drainage problems, and we will email you as your reports move forward.',
      ],
      button: {
        label: 'Confirm my email',
        url: `${appUrl()}/verify-email?token=${token}`,
      },
      footnote: `The link expires in ${VERIFY_HOURS} hours. If you didn't create an account, ignore this email.`,
    });
  }

  async resendVerification(actor: Actor) {
    if (actor.role !== 'citizen')
      throw new ForbiddenException('Only citizen accounts need confirming');
    const user = await this.users.findById('citizen', actor.id);
    if (!user) throw new NotFoundException('Account not found');
    if (user.emailVerified)
      return { message: 'Your email is already confirmed.', verified: true };
    if (!this.mail.enabled)
      throw new ServiceUnavailableException(
        'Email is not set up on this server.',
      );
    await this.sendVerification(user);
    return {
      message: `We sent a new confirmation link to ${user.email}.`,
      verified: false,
    };
  }

  async verifyEmail(token: string) {
    const row = await this.consumeToken('verify_email', token);
    await this.users.markEmailVerified(row.userId);
    await this.audit.record('email_verified', {
      role: row.role,
      id: row.userId,
    });
    return { message: 'Email confirmed. You can now report problems.' };
  }

  /** Throws when a citizen still has to confirm their email. */
  async assertCitizenVerified(citizenId: number) {
    if (!this.verificationRequired()) return;
    const user = await this.users.findById('citizen', citizenId);
    if (user && !user.emailVerified) {
      throw new ForbiddenException(
        `Please confirm your email first — we sent a link to ${user.email}. You can ask for a new link on your dashboard.`,
      );
    }
  }

  // ── Google sign-in ─────────────────────────────────────────────────────

  async googleSignIn(role: Role, credential: string) {
    if (!this.google)
      throw new ServiceUnavailableException(
        'Google sign-in is not set up on this server.',
      );
    let payload:
      | { sub: string; email?: string; email_verified?: boolean; name?: string }
      | undefined;
    try {
      const ticket = await this.google.verifyIdToken({
        idToken: credential,
        audience: process.env.GOOGLE_CLIENT_ID.trim(),
      });
      payload = ticket.getPayload();
    } catch (err) {
      this.logger.warn(`Google token rejected: ${String(err)}`);
    }
    if (!payload?.sub || !payload.email || !payload.email_verified) {
      throw new UnauthorizedException(
        'Google could not confirm this account. Please try again.',
      );
    }

    let user = await this.users.findByEmail(role, payload.email);
    let created = false;
    if (!user) {
      if (role !== 'citizen') {
        throw new ForbiddenException(
          `No ${ROLE_LABEL[role].toLowerCase()} account uses ${payload.email}. Ask a city corporation admin to add you with this Google address first.`,
        );
      }
      user = await this.users.createGoogleCitizen(
        payload.name || payload.email.split('@')[0],
        payload.email,
      );
      created = true;
    }

    if (user.pendingApproval) {
      throw new ForbiddenException(PENDING_OFFICER_MESSAGE);
    }

    const settings = await this.security.settingsFor(role, user.id);
    if (settings.googleSub && settings.googleSub !== payload.sub) {
      throw new ForbiddenException(
        'This account is linked to a different Google account.',
      );
    }
    await this.security.assertNotLocked(role, user.id);
    if (!settings.googleSub)
      await this.security.update(role, user.id, { googleSub: payload.sub });
    // Google has confirmed the address
    if (role === 'citizen' && !user.emailVerified)
      await this.users.markEmailVerified(user.id);
    if (created)
      await this.audit.record(
        'account_created_google',
        { role, id: user.id, name: user.name },
        user.email,
      );
    await this.security.loginSucceeded(user, 'google');

    return {
      token: issueSessionToken(role, user),
      role,
      created,
      user: { id: user.id, name: user.name, email: user.email },
    };
  }

  // ── The signed-in user's own security settings ─────────────────────────

  async me(actor: Actor) {
    const user = await this.users.findById(actor.role, actor.id, true);
    if (!user) throw new NotFoundException('Account not found');
    const s = await this.security.settingsFor(actor.role, actor.id);
    return {
      role: actor.role,
      email: user.email,
      emailVerified: actor.role === 'citizen' ? !!user.emailVerified : true,
      verificationRequired:
        actor.role === 'citizen' && this.verificationRequired(),
      hasPassword: !!user.password,
      googleLinked: !!s.googleSub,
      emailNotifications: s.emailNotifications,
      lastLoginAt: s.lastLoginAt,
      lastLoginIp: s.lastLoginIp,
      emailEnabled: this.mail.enabled,
      smsEnabled: this.sms.enabled && actor.role === 'citizen',
      phone: s.phone ? formatPhone(s.phone) : null,
      smsNotifications: !!s.phone && s.smsNotifications,
    };
  }

  async setPreferences(actor: Actor, emailNotifications: boolean) {
    await this.security.update(actor.role, actor.id, { emailNotifications });
    await this.audit.record(
      emailNotifications ? 'email_notifications_on' : 'email_notifications_off',
      { role: actor.role, id: actor.id },
    );
    return { emailNotifications };
  }

  async signOutEverywhere(actor: Actor) {
    await this.security.revokeSessions(actor.role, actor.id);
    await this.audit.record('signed_out_everywhere', {
      role: actor.role,
      id: actor.id,
    });
    return { message: 'Signed out of every device.' };
  }

  async unlinkGoogle(actor: Actor) {
    const user = await this.users.findById(actor.role, actor.id, true);
    if (!user?.password) {
      throw new BadRequestException(
        'Set a password first, otherwise you could not sign in any more.',
      );
    }
    await this.security.update(actor.role, actor.id, { googleSub: null });
    await this.audit.record('google_unlinked', {
      role: actor.role,
      id: actor.id,
      name: user.name,
    });
    return { googleLinked: false };
  }
}

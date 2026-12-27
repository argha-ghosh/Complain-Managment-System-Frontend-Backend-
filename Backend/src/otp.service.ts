import { Injectable } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { randomInt } from 'crypto';

/** Wrong guesses allowed per code before it is thrown away. */
const MAX_ATTEMPTS = 5;

@Injectable()
export class OtpService {
  // Codes live in memory for 5 minutes; a restart simply means asking for a new one
  private otpStore: Map<
    string,
    { otp: string; expiresAt: number; attempts: number }
  > = new Map();

  // Reuse one transporter instance instead of recreating on every call
  private readonly transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_PASSWORD,
    },
  });

  generateOtp(): string {
    // Use crypto.randomInt for a cryptographically secure 6-digit OTP
    return randomInt(100000, 1000000).toString();
  }

  async sendOtp(email: string): Promise<void> {
    const otp = this.generateOtp();
    this.pruneExpired();

    this.otpStore.set(email, {
      otp,
      expiresAt: Date.now() + 5 * 60 * 1000, // 5 minutes
      attempts: 0,
    });

    await this.transporter.sendMail({
      from: process.env.GMAIL_USER,
      to: email,
      subject: 'ZonePortal — Your OTP Code',
      html: `
        <div style="font-family: Arial; max-width: 400px; margin: auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
          <h2 style="color: #16a34a;">🌿 ZonePortal</h2>
          <p>Your OTP verification code is:</p>
          <h1 style="letter-spacing: 8px; color: #16a34a;">${otp}</h1>
          <p style="color: #888; font-size: 12px;">This code expires in 5 minutes.</p>
        </div>
      `,
    });
  }

  verifyOtp(email: string, otp: string): boolean {
    const record = this.otpStore.get(email);
    if (!record) return false;
    if (Date.now() > record.expiresAt) {
      this.otpStore.delete(email);
      return false;
    }
    if (record.otp !== otp) {
      // A 6-digit code can't be guessed in 5 tries; after that a new code is needed
      record.attempts += 1;
      if (record.attempts >= MAX_ATTEMPTS) this.otpStore.delete(email);
      return false;
    }
    this.otpStore.delete(email);
    // Remember that this email was verified so a follow-up request
    // (e.g. sign-up) can confirm it server-side.
    this.verifiedStore.set(email, Date.now() + 15 * 60 * 1000); // 15 minutes
    return true;
  }

  // Emails that passed OTP verification recently (email -> expiry timestamp)
  private verifiedStore: Map<string, number> = new Map();

  /** Drops codes and verifications nobody used, so the maps can't grow forever. */
  private pruneExpired(): void {
    const now = Date.now();
    for (const [email, record] of this.otpStore) {
      if (record.expiresAt < now) this.otpStore.delete(email);
    }
    for (const [email, expiresAt] of this.verifiedStore) {
      if (expiresAt < now) this.verifiedStore.delete(email);
    }
  }

  /** Returns true (and forgets the email) if it was OTP-verified in the last 15 minutes. */
  consumeVerifiedEmail(email: string): boolean {
    const expiresAt = this.verifiedStore.get(email);
    if (!expiresAt) return false;
    this.verifiedStore.delete(email);
    return Date.now() <= expiresAt;
  }
}

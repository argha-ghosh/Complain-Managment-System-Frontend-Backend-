import { Injectable, Logger } from '@nestjs/common';

/**
 * Bangladeshi mobile number in one fixed form: "8801XXXXXXXXX" (13 digits).
 * Accepts 01XXXXXXXXX, 8801XXXXXXXXX and +880 1XXX-XXXXXX. Null if not a BD mobile.
 */
export function normalizeBdPhone(
  input: string | null | undefined,
): string | null {
  const digits = (input ?? '').replace(/[^\d]/g, '');
  const local = digits.startsWith('880')
    ? digits.slice(2)
    : digits.startsWith('0')
      ? digits
      : `0${digits}`;
  // Operators use 013–019
  return /^01[3-9]\d{8}$/.test(local) ? `88${local}` : null;
}

/** 8801712345678 → 01712-xxx678, for showing a number without revealing it all */
export function maskPhone(phone: string): string {
  const local = phone.replace(/^88/, '');
  return `${local.slice(0, 5)}-xxx${local.slice(-3)}`;
}

/** Readable form: 01712-345678 */
export function formatPhone(phone: string): string {
  const local = phone.replace(/^88/, '');
  return `${local.slice(0, 5)}-${local.slice(5)}`;
}

type Provider = 'bulksmsbd' | 'log' | 'off';

/**
 * Sends text messages through BulkSMSBD (a Bangladeshi SMS gateway).
 * Without an API key it runs in "log" mode in development: messages are printed
 * to the backend console instead of being sent, so codes can still be tested.
 */
@Injectable()
export class SmsService {
  private readonly logger = new Logger('SMS');
  private readonly provider: Provider;
  private readonly apiKey = process.env.SMS_API_KEY?.trim() ?? '';
  private readonly senderId = process.env.SMS_SENDER_ID?.trim() ?? '';

  constructor() {
    const chosen = (process.env.SMS_PROVIDER ?? '').trim().toLowerCase();
    const production = process.env.NODE_ENV === 'production';
    if (chosen === 'off' || process.env.SMS_DISABLED === 'true') {
      this.provider = 'off';
    } else if (chosen === 'bulksmsbd' || (!chosen && this.apiKey)) {
      this.provider = this.apiKey && this.senderId ? 'bulksmsbd' : 'off';
      if (this.provider === 'off')
        this.logger.warn(
          'SMS_PROVIDER is bulksmsbd but SMS_API_KEY or SMS_SENDER_ID is missing; SMS is off.',
        );
    } else {
      // Printing one-time codes to a log is only acceptable on a developer's machine
      this.provider = production ? 'off' : 'log';
    }
    if (this.provider === 'log')
      this.logger.log(
        'No SMS gateway set up: text messages are printed here instead of sent.',
      );
  }

  /** Whether the site can send texts at all (log mode counts, for local testing). */
  get enabled(): boolean {
    return this.provider !== 'off';
  }

  /** True when texts really go out to phones. */
  get live(): boolean {
    return this.provider === 'bulksmsbd';
  }

  /** Sends one message. Never throws; returns whether it was accepted. */
  async send(phone: string, text: string): Promise<boolean> {
    const to = normalizeBdPhone(phone);
    if (!to || this.provider === 'off') return false;
    const body = text.length > 300 ? `${text.slice(0, 297)}...` : text;

    if (this.provider === 'log') {
      this.logger.log(`[not sent] to ${formatPhone(to)}: ${body}`);
      return true;
    }

    try {
      const params = new URLSearchParams({
        api_key: this.apiKey,
        type: 'text',
        number: to,
        senderid: this.senderId,
        message: body,
      });
      const res = await fetch('https://bulksmsbd.net/api/smsapi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params,
        signal: AbortSignal.timeout(10_000),
      });
      const data = (await res.json().catch(() => ({}))) as {
        response_code?: number;
        error_message?: string;
      };
      // 202 = accepted for delivery
      if (data.response_code === 202) return true;
      this.logger.warn(
        `BulkSMSBD refused a message to ${maskPhone(to)}: ${data.response_code ?? res.status} ${data.error_message ?? ''}`,
      );
    } catch (err) {
      this.logger.warn(
        `Could not send SMS to ${maskPhone(to)}: ${String(err)}`,
      );
    }
    return false;
  }
}

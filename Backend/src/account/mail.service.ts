import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

/** Address of the website, for links in emails. */
export function appUrl(): string {
  const explicit = process.env.FRONTEND_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, '');
  const firstOrigin = (process.env.CORS_ORIGIN || '').split(',')[0]?.trim();
  return (firstOrigin || 'http://localhost:5000').replace(/\/$/, '');
}

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ESCAPES[c]);

// RFC 2606 / 6761 names that can never receive mail (used by tests and examples)
const UNDELIVERABLE =
  /@(?:[^@]+\.)?(?:example\.(?:com|net|org)|[^@]*\.(?:test|example|invalid|localhost))$/i;

export type MailContent = {
  subject: string;
  /** Short heading inside the email */
  title: string;
  /** Plain-text paragraphs (escaped for you) */
  paragraphs: string[];
  button?: { label: string; url: string };
  /** Small grey line at the bottom */
  footnote?: string;
};

@Injectable()
export class MailService {
  private readonly logger = new Logger('Mail');
  private readonly transporter: nodemailer.Transporter | null;
  private readonly from: string;

  constructor() {
    const user = process.env.GMAIL_USER?.trim();
    const pass = process.env.GMAIL_PASSWORD?.trim();
    this.from =
      process.env.MAIL_FROM?.trim() ||
      (user ? `"Dhaka Road & Drainage" <${user}>` : '');
    this.transporter =
      user && pass && process.env.MAIL_DISABLED !== 'true'
        ? nodemailer.createTransport({
            host: process.env.MAIL_HOST || 'smtp.gmail.com',
            port: Number(process.env.MAIL_PORT || 587),
            secure: process.env.MAIL_SECURE === 'true',
            auth: { user, pass },
          })
        : null;
  }

  /** Whether emails can actually be delivered. */
  get enabled(): boolean {
    return !!this.transporter;
  }

  /**
   * Sends a branded email. Never throws: returns false when it could not be sent.
   * Outside production the content is also logged so links can be clicked locally.
   */
  async send(
    to: string | null | undefined,
    content: MailContent,
  ): Promise<boolean> {
    if (!to) return false;
    if (process.env.NODE_ENV !== 'production') {
      this.logger.log(
        `→ ${to}: ${content.subject}${content.button ? `  [${content.button.url}]` : ''}`,
      );
    }
    if (!this.transporter || UNDELIVERABLE.test(to)) return false;
    try {
      await this.transporter.sendMail({
        from: this.from,
        to,
        subject: content.subject,
        text: this.text(content),
        html: this.html(content),
      });
      return true;
    } catch (err) {
      this.logger.warn(
        `Could not send "${content.subject}" to ${to}: ${String(err)}`,
      );
      return false;
    }
  }

  private text(c: MailContent): string {
    return [
      c.title,
      '',
      ...c.paragraphs,
      ...(c.button ? ['', `${c.button.label}: ${c.button.url}`] : []),
      ...(c.footnote ? ['', c.footnote] : []),
      '',
      '— Dhaka Road & Drainage',
    ].join('\n');
  }

  private html(c: MailContent): string {
    const p = c.paragraphs
      .map(
        (t) =>
          `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#334155">${escapeHtml(t)}</p>`,
      )
      .join('');
    const button = c.button
      ? `<p style="margin:22px 0 8px"><a href="${escapeHtml(c.button.url)}" style="display:inline-block;background:#0d9488;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:10px">${escapeHtml(c.button.label)}</a></p>
         <p style="margin:0 0 6px;font-size:12px;color:#94a3b8;word-break:break-all">Or open: ${escapeHtml(c.button.url)}</p>`
      : '';
    const foot = c.footnote
      ? `<p style="margin:18px 0 0;font-size:12px;line-height:1.5;color:#94a3b8">${escapeHtml(c.footnote)}</p>`
      : '';
    return `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Segoe UI,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0">
<tr><td style="background:#0f766e;padding:18px 26px;color:#ffffff;font-size:16px;font-weight:700;letter-spacing:.2px">Dhaka Road &amp; Drainage</td></tr>
<tr><td style="padding:26px">
<h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;color:#0f172a">${escapeHtml(c.title)}</h1>
${p}${button}${foot}
</td></tr></table>
<p style="font-size:11px;color:#94a3b8;margin:14px 0 0">Dhaka North &amp; South City Corporations · Road and drainage issue reporting</p>
</td></tr></table></body></html>`;
  }
}

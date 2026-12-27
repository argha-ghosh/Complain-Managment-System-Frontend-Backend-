import { Throttle } from '@nestjs/throttler';

/** Sign-in style endpoints: 10 tries a minute per IP. */
export const AuthThrottle = () =>
  Throttle({ default: { limit: 10, ttl: 60_000 } });

/** Endpoints that send email: 5 per 15 minutes per IP. */
export const MailThrottle = () =>
  Throttle({ default: { limit: 5, ttl: 15 * 60_000 } });

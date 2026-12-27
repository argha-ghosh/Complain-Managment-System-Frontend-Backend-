import * as jwt from 'jsonwebtoken';
import { requireEnvValue } from '../common/jwt-secret';
import type { Role } from '../activity/notification.entity';

/**
 * Signs a login token in the same shape each role's own login returns, so tokens
 * from Google sign-in work everywhere the password-login tokens do.
 */
export function issueSessionToken(
  role: Role,
  user: { id: number; email: string },
): string {
  switch (role) {
    case 'citizen':
    case 'field_engineer':
      return jwt.sign(
        { id: user.id, email: user.email, role },
        requireEnvValue('JWT_SECRET'),
        {
          expiresIn: '7d',
        },
      );
    case 'zone_officer':
      return jwt.sign(
        { sub: user.id, email: user.email },
        requireEnvValue('JWT_SECRET'),
        {
          expiresIn: '1h',
        },
      );
    case 'admin':
      return jwt.sign(
        { sub: user.id, email: user.email },
        requireEnvValue('ADMIN_JWT_SECRET'),
        {
          expiresIn: '1h',
        },
      );
  }
}

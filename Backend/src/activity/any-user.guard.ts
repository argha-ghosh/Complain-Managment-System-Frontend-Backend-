import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import * as jwt from 'jsonwebtoken';
import { requireEnvValue } from '../common/jwt-secret';
import type { Role } from './notification.entity';
import { SecurityService } from '../account/security.service';

export type Actor = { role: Role; id: number; email?: string };
export type ActorRequest = Request & { actor: Actor };

/** Reads a token of any role. Returns null when it is invalid or expired (not checked for sign-out). */
export function actorFromToken(
  token: string,
): (Actor & { iat?: number }) | null {
  try {
    const p = jwt.verify(
      token,
      requireEnvValue('JWT_SECRET'),
    ) as jwt.JwtPayload;
    if (p.role === 'citizen' || p.role === 'field_engineer') {
      return {
        role: p.role as Role,
        id: Number(p.id ?? p.sub),
        email: p.email as string,
        iat: p.iat,
      };
    }
    if (!p.role || p.role === 'zone_officer') {
      return {
        role: 'zone_officer',
        id: Number(p.sub),
        email: p.email as string,
        iat: p.iat,
      };
    }
    return null;
  } catch {
    /* not a user token: try the admin secret */
  }
  try {
    const p = jwt.verify(
      token,
      requireEnvValue('ADMIN_JWT_SECRET'),
    ) as jwt.JwtPayload;
    return {
      role: 'admin',
      id: Number(p.sub ?? p.id),
      email: p.email as string,
      iat: p.iat,
    };
  } catch {
    return null;
  }
}

/**
 * Accepts a token from any role:
 * citizens and engineers carry a role claim, zone officers have none (same secret),
 * admins are signed with their own secret.
 */
@Injectable()
export class AnyUserGuard implements CanActivate {
  constructor(private readonly security: SecurityService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ActorRequest>();
    const header = request.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    if (!token) throw new UnauthorizedException('Bearer token is required');

    const found = actorFromToken(token);
    if (!found) throw new UnauthorizedException('Invalid or expired token');
    await this.security.assertSessionValid(found.role, found.id, found.iat);
    request.actor = { role: found.role, id: found.id, email: found.email };
    return true;
  }
}

/** Actor for routes guarded by Passport's 'jwt' (officer) or 'admin-jwt' strategies. */
export function actorFromPassport(
  user: { userId?: number; id?: number; email?: string } | undefined,
): Actor | null {
  if (!user) return null;
  if (user.userId != null)
    return { role: 'zone_officer', id: Number(user.userId), email: user.email };
  if (user.id != null)
    return { role: 'admin', id: Number(user.id), email: user.email };
  return null;
}

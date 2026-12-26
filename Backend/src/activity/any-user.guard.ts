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

export type Actor = { role: Role; id: number; email?: string };
export type ActorRequest = Request & { actor: Actor };

/**
 * Accepts a token from any role:
 * citizens and engineers carry a role claim, zone officers have none (same secret),
 * admins are signed with their own secret.
 */
@Injectable()
export class AnyUserGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<ActorRequest>();
    const header = request.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    if (!token) throw new UnauthorizedException('Bearer token is required');

    const actor = this.fromUserToken(token) ?? this.fromAdminToken(token);
    if (!actor) throw new UnauthorizedException('Invalid or expired token');
    request.actor = actor;
    return true;
  }

  private fromUserToken(token: string): Actor | null {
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
        };
      }
      if (!p.role || p.role === 'zone_officer') {
        return {
          role: 'zone_officer',
          id: Number(p.sub),
          email: p.email as string,
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  private fromAdminToken(token: string): Actor | null {
    try {
      const p = jwt.verify(
        token,
        requireEnvValue('ADMIN_JWT_SECRET'),
      ) as jwt.JwtPayload;
      return {
        role: 'admin',
        id: Number(p.sub ?? p.id),
        email: p.email as string,
      };
    } catch {
      return null;
    }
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

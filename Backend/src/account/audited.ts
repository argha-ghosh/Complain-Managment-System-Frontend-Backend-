import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { Observable, tap } from 'rxjs';
import { AuditService, type AuditActor } from './audit.service';
import type { Role } from '../activity/notification.entity';

type AuditRequest = Request & {
  actor?: { role: Role; id: number };
  user?: { userId?: number; id?: number; role?: string; sub?: number };
};

type AuditMeta = {
  action: string;
  target?: (req: AuditRequest) => string | undefined;
  details?: (req: AuditRequest) => string | undefined;
};

const AUDIT_KEY = 'audit:action';

/** Records the action in the audit log when the handler succeeds. */
export const Audited = (
  action: string,
  target?: AuditMeta['target'],
  details?: AuditMeta['details'],
) => SetMetadata(AUDIT_KEY, { action, target, details } satisfies AuditMeta);

/** Who made the request, whichever guard checked it. */
function actorOf(req: AuditRequest): AuditActor | null {
  if (req.actor) return { role: req.actor.role, id: req.actor.id };
  const u = req.user;
  if (!u) return null;
  if (u.role === 'citizen' || u.role === 'field_engineer') {
    return { role: u.role, id: Number(u.id ?? u.sub) };
  }
  if (u.userId != null) return { role: 'zone_officer', id: Number(u.userId) };
  if (u.id != null) return { role: 'admin', id: Number(u.id) };
  return null;
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly audit: AuditService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const meta = this.reflector.get<AuditMeta | undefined>(
      AUDIT_KEY,
      context.getHandler(),
    );
    if (!meta || context.getType() !== 'http') return next.handle();
    const req = context.switchToHttp().getRequest<AuditRequest>();
    return next.handle().pipe(
      tap(() => {
        void this.audit.record(
          meta.action,
          actorOf(req),
          meta.target?.(req),
          meta.details?.(req),
        );
      }),
    );
  }
}

/** Helpers for common targets */
export const param =
  (label: string, name = 'id') =>
  (req: AuditRequest) =>
    `${label} #${String(req.params?.[name] ?? '?')}`;
export const bodyField =
  (field: string) =>
  (req: AuditRequest): string | undefined => {
    const value = (req.body as Record<string, unknown> | undefined)?.[field];
    if (value == null) return undefined;
    const text =
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean'
        ? String(value)
        : JSON.stringify(value);
    return text.slice(0, 200);
  };

import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { AuditLogEntity } from './audit-log.entity';
import { currentRequest } from '../common/request-context';
import { UsersService } from './users.service';
import type { Role } from '../activity/notification.entity';

export type AuditActor = {
  role: Role | 'system';
  id?: number | null;
  name?: string | null;
};

@Injectable()
export class AuditService {
  private readonly logger = new Logger('Audit');

  constructor(
    @InjectRepository(AuditLogEntity)
    private readonly logs: Repository<AuditLogEntity>,
    private readonly users: UsersService,
  ) {}

  /** Records an action. Never throws, so auditing can't break the action itself. */
  async record(
    action: string,
    actor: AuditActor | null,
    target?: string,
    details?: string,
  ) {
    try {
      let name = actor?.name ?? null;
      if (!name && actor && actor.role !== 'system' && actor.id != null) {
        name = (await this.users.findById(actor.role, actor.id))?.name ?? null;
      }
      await this.logs.insert({
        action,
        actorRole: actor?.role ?? null,
        actorId: actor?.id ?? null,
        actorName: actor?.role === 'system' ? 'System' : name,
        target: target ?? null,
        details: details ?? null,
        ip: currentRequest().ip ?? null,
      });
    } catch (err) {
      this.logger.warn(`Could not record ${action}: ${String(err)}`);
    }
  }

  async list(q: {
    action?: string;
    role?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  }) {
    const pageSize = Math.min(Math.max(q.pageSize ?? 50, 1), 500);
    const page = Math.max(q.page ?? 1, 1);
    const qb = this.logs
      .createQueryBuilder('a')
      .orderBy('a.createdAt', 'DESC')
      .addOrderBy('a.id', 'DESC');
    if (q.action) qb.andWhere('a.action = :action', { action: q.action });
    if (q.role) qb.andWhere('a.actorRole = :role', { role: q.role });
    if (q.search) {
      const s = `%${q.search}%`;
      qb.andWhere(
        new Brackets((b) =>
          b
            .where('a.actorName ILIKE :s', { s })
            .orWhere('a.target ILIKE :s', { s })
            .orWhere('a.details ILIKE :s', { s })
            .orWhere('a.ip ILIKE :s', { s }),
        ),
      );
    }
    const [items, total] = await qb
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    const actions = await this.logs
      .createQueryBuilder('a')
      .select('DISTINCT a.action', 'action')
      .orderBy('action')
      .getRawMany<{ action: string }>();
    return {
      items,
      total,
      page,
      pageSize,
      actions: actions.map((a) => a.action),
    };
  }
}

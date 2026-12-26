import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { NotificationEntity, type Role } from './notification.entity';
import { ComplaintEventEntity, type EventType } from './complaint-event.entity';
import type { Actor } from './any-user.guard';

const NAME_TABLE: Record<Role, string> = {
  citizen: 'citizen',
  zone_officer: 'zone_officer',
  field_engineer: 'field_engineer',
  admin: 'admin',
};

/** Where staff open a complaint in the frontend */
export const complaintLink = {
  citizen: (id: number) => `/citizen/complaints/${id}`,
  zone_officer: (id: number) => `/ZoneOfficer/CitizenComplaints?open=${id}`,
  admin: (id: number) => `/admin/complaints?open=${id}`,
};

@Injectable()
export class ActivityService {
  private readonly logger = new Logger(ActivityService.name);

  constructor(
    @InjectRepository(NotificationEntity)
    private readonly notifications: Repository<NotificationEntity>,
    @InjectRepository(ComplaintEventEntity)
    private readonly events: Repository<ComplaintEventEntity>,
    @InjectDataSource() private readonly db: DataSource,
  ) {}

  // ── Notifications ──────────────────────────────────────────────────────

  /** Never lets a notification failure break the action that caused it. */
  async notify(
    role: Role,
    recipientId: number | null | undefined,
    title: string,
    message: string,
    link?: string,
  ) {
    if (recipientId == null) return;
    try {
      await this.notifications.insert({
        recipientRole: role,
        recipientId,
        title,
        message,
        link,
        read: false,
      });
    } catch (err) {
      this.logger.warn(`Could not save notification: ${String(err)}`);
    }
  }

  /** Like notify(), but skipped while the same message is still unread (e.g. repeated "me too" toggles). */
  async notifyOnce(
    role: Role,
    recipientId: number | null | undefined,
    title: string,
    message: string,
    link?: string,
  ) {
    if (recipientId == null) return;
    const pending = await this.notifications.count({
      where: { recipientRole: role, recipientId, title, message, read: false },
    });
    if (!pending) await this.notify(role, recipientId, title, message, link);
  }

  /** Notify every zone officer and every admin. */
  async notifyStaff(title: string, message: string, complaintId?: number) {
    try {
      const officers = await this.db.query<{ id: number }[]>(
        'SELECT id FROM zone_officer',
      );
      const admins = await this.db.query<{ id: number }[]>(
        'SELECT id FROM admin',
      );
      const rows = [
        ...officers.map((o) => ({
          recipientRole: 'zone_officer' as Role,
          recipientId: o.id,
          link: complaintId
            ? complaintLink.zone_officer(complaintId)
            : undefined,
        })),
        ...admins.map((a) => ({
          recipientRole: 'admin' as Role,
          recipientId: a.id,
          link: complaintId ? complaintLink.admin(complaintId) : undefined,
        })),
      ].map((r) => ({ ...r, title, message, read: false }));
      if (rows.length) await this.notifications.insert(rows);
    } catch (err) {
      this.logger.warn(`Could not notify staff: ${String(err)}`);
    }
  }

  async listFor(actor: Actor, limit = 30) {
    const where = { recipientRole: actor.role, recipientId: actor.id };
    const [items, unread] = await Promise.all([
      this.notifications.find({
        where,
        order: { createdAt: 'DESC' },
        take: Math.min(Math.max(limit, 1), 100),
      }),
      this.notifications.count({ where: { ...where, read: false } }),
    ]);
    return { items, unread };
  }

  async markRead(actor: Actor, id: number) {
    const result = await this.notifications.update(
      { id, recipientRole: actor.role, recipientId: actor.id },
      { read: true },
    );
    if (!result.affected) throw new NotFoundException('Notification not found');
    return { ok: true };
  }

  async markAllRead(actor: Actor) {
    await this.notifications.update(
      { recipientRole: actor.role, recipientId: actor.id, read: false },
      { read: true },
    );
    return { ok: true };
  }

  async clearFor(actor: Actor) {
    await this.notifications.delete({
      recipientRole: actor.role,
      recipientId: actor.id,
      read: true,
    });
    return { ok: true };
  }

  // ── Complaint timeline ─────────────────────────────────────────────────

  async actorName(actor?: Actor | null): Promise<string | undefined> {
    if (!actor) return undefined;
    try {
      const rows = await this.db.query<{ name: string }[]>(
        `SELECT name FROM ${NAME_TABLE[actor.role]} WHERE id = $1`,
        [actor.id],
      );
      return rows[0]?.name;
    } catch {
      return undefined;
    }
  }

  async log(
    complaintId: number | null | undefined,
    type: EventType,
    message: string,
    actor?: Actor | null,
  ) {
    if (complaintId == null) return;
    try {
      await this.events.insert({
        complaintId,
        type,
        message,
        actorRole: actor?.role,
        actorName: await this.actorName(actor),
      });
    } catch (err) {
      this.logger.warn(`Could not log complaint event: ${String(err)}`);
    }
  }

  async removeForComplaint(complaintId: number) {
    await this.events.delete({ complaintId });
  }

  /** Timeline, oldest first. Citizens see their own complaints; engineers the ones assigned to them. */
  async timeline(complaintId: number, actor: Actor) {
    const rows = await this.db.query<{ citizenId: number | null }[]>(
      'SELECT "citizenId" FROM citizen_complaint WHERE "complaintId" = $1',
      [complaintId],
    );
    if (!rows.length)
      throw new NotFoundException(`Complaint ${complaintId} not found`);
    if (actor.role === 'citizen' && rows[0].citizenId !== actor.id) {
      throw new ForbiddenException('This complaint does not belong to you');
    }
    if (actor.role === 'field_engineer') {
      const assigned = await this.db.query<unknown[]>(
        'SELECT 1 FROM engineer_assignment WHERE "complaintId" = $1 AND "engineerId" = $2',
        [complaintId, actor.id],
      );
      if (!assigned.length)
        throw new ForbiddenException('This complaint is not assigned to you');
    }
    return this.events.find({
      where: { complaintId },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
  }
}

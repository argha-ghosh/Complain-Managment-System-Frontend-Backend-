import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { NotificationEntity, type Role } from './notification.entity';
import { ComplaintEventEntity, type EventType } from './complaint-event.entity';
import type { Actor } from './any-user.guard';
import { ComplaintMessageEntity } from './complaint-message.entity';
import { MailService, appUrl } from '../account/mail.service';
import { UsersService } from '../account/users.service';
import { SecurityService } from '../account/security.service';
import { SmsService } from '../account/sms.service';
import {
  RealtimeService,
  STAFF_ROOM,
  userRoom,
} from '../realtime/realtime.service';

type Recipient = { role: Role; id: number };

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
    @InjectRepository(ComplaintMessageEntity)
    private readonly messages: Repository<ComplaintMessageEntity>,
    @InjectDataSource() private readonly db: DataSource,
    private readonly mail: MailService,
    private readonly users: UsersService,
    private readonly security: SecurityService,
    private readonly realtime: RealtimeService,
    private readonly sms: SmsService,
  ) {}

  /** Live push + email for notifications that were just saved. */
  private deliver(
    recipients: Recipient[],
    title: string,
    message: string,
    link?: (r: Recipient) => string | undefined,
    sms = true,
  ) {
    for (const r of recipients) {
      this.realtime.toUser(r.role, r.id, 'notification', {
        title,
        message,
        link: link?.(r),
      });
    }
    void this.email(recipients, title, message, link);
    if (sms) void this.text(recipients, title, message, link);
  }

  /** Short text message to citizens who confirmed a number and kept SMS on. */
  private async text(
    recipients: Recipient[],
    title: string,
    message: string,
    link?: (r: Recipient) => string | undefined,
  ) {
    if (!this.sms.enabled) return;
    try {
      const phones = await this.security.smsTargets(recipients);
      for (const r of recipients) {
        const phone = phones.get(`${r.role}:${r.id}`);
        if (!phone) continue;
        const path = link?.(r);
        const body = `${title}: ${message}`.replace(/\s+/g, ' ').trim();
        const url = path ? ` ${appUrl()}${path}` : '';
        // Keep it near one or two SMS parts
        const room = 300 - url.length;
        await this.sms.send(
          phone,
          (body.length > room ? `${body.slice(0, room - 3)}...` : body) + url,
        );
      }
    } catch (err) {
      this.logger.warn(`Could not text notification: ${String(err)}`);
    }
  }

  private async email(
    recipients: Recipient[],
    title: string,
    message: string,
    link?: (r: Recipient) => string | undefined,
  ) {
    if (!this.mail.enabled || !recipients.length) return;
    try {
      const [contacts, optedOut] = await Promise.all([
        this.users.contacts(recipients),
        this.security.emailOptOuts(recipients),
      ]);
      for (const r of recipients) {
        const key = `${r.role}:${r.id}`;
        const person = contacts.get(key);
        if (!person || optedOut.has(key)) continue;
        const path = link?.(r);
        await this.mail.send(person.email, {
          subject: title,
          title,
          paragraphs: [`Hello ${person.name},`, message],
          button: path
            ? { label: 'Open in the app', url: `${appUrl()}${path}` }
            : undefined,
          footnote:
            'You get these emails because notifications are on for your account. You can turn them off on your profile page.',
        });
      }
    } catch (err) {
      this.logger.warn(`Could not email notification: ${String(err)}`);
    }
  }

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
      this.deliver([{ role, id: recipientId }], title, message, () => link);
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

  /**
   * One notice to many citizens, skipping anyone who already has this title.
   * No text messages: people turned those on for updates about their own reports.
   */
  async notifyCitizensOnce(
    ids: number[],
    title: string,
    message: string,
    link?: string,
  ) {
    if (!ids.length) return;
    try {
      const had = await this.notifications.find({
        where: { recipientRole: 'citizen', recipientId: In(ids), title },
        select: { recipientId: true },
      });
      const skip = new Set(had.map((n) => n.recipientId));
      const targets = ids.filter((id) => !skip.has(id));
      if (!targets.length) return;
      await this.notifications.insert(
        targets.map((recipientId) => ({
          recipientRole: 'citizen' as const,
          recipientId,
          title,
          message,
          link,
          read: false,
        })),
      );
      this.deliver(
        targets.map((id) => ({ role: 'citizen' as const, id })),
        title,
        message,
        () => link,
        false,
      );
    } catch (err) {
      this.logger.warn(`Could not notify citizens: ${String(err)}`);
    }
  }

  /** Notify every admin (e.g. an officer is waiting for approval). */
  async notifyAdmins(title: string, message: string, link?: string) {
    try {
      const admins = await this.db.query<{ id: number }[]>(
        'SELECT id FROM admin',
      );
      for (const a of admins)
        await this.notify('admin', a.id, title, message, link);
    } catch (err) {
      this.logger.warn(`Could not notify admins: ${String(err)}`);
    }
  }

  /** Notify every approved zone officer and every admin. With once, people who still have the same unread title are skipped. */
  async notifyStaff(
    title: string,
    message: string,
    complaintId?: number,
    once = false,
    link?: string,
  ) {
    try {
      const officers = await this.db.query<{ id: number }[]>(
        'SELECT id FROM zone_officer WHERE "pendingApproval" = false',
      );
      const admins = await this.db.query<{ id: number }[]>(
        'SELECT id FROM admin',
      );
      const rows = [
        ...officers.map((o) => ({
          recipientRole: 'zone_officer' as const,
          recipientId: o.id,
          link: complaintId ? complaintLink.zone_officer(complaintId) : link,
        })),
        ...admins.map((a) => ({
          recipientRole: 'admin' as const,
          recipientId: a.id,
          link: complaintId ? complaintLink.admin(complaintId) : link,
        })),
      ].map((r) => ({ ...r, title, message, read: false }));
      let targets = rows;
      if (once && rows.length) {
        const pending = await this.db.query<
          { recipientRole: Role; recipientId: number }[]
        >(
          `SELECT "recipientRole", "recipientId" FROM notification
            WHERE read = false AND title = $1 AND "recipientRole" IN ('zone_officer', 'admin')`,
          [title],
        );
        const skip = new Set(
          pending.map((p) => `${p.recipientRole}:${p.recipientId}`),
        );
        targets = rows.filter(
          (r) => !skip.has(`${r.recipientRole}:${r.recipientId}`),
        );
      }
      if (targets.length) {
        await this.notifications.insert(targets);
        this.deliver(
          targets.map((r) => ({ role: r.recipientRole, id: r.recipientId })),
          title,
          message,
          (r) =>
            complaintId
              ? complaintLink[r.role as 'zone_officer' | 'admin'](complaintId)
              : link,
        );
      }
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
    void this.pushUpdate(complaintId, type);
  }

  /** Everyone who can see this complaint: its citizen, its engineers and staff. */
  private async audienceRooms(complaintId: number): Promise<string[]> {
    const rooms = [STAFF_ROOM];
    const owner = await this.db.query<{ citizenId: number | null }[]>(
      'SELECT "citizenId" FROM citizen_complaint WHERE "complaintId" = $1',
      [complaintId],
    );
    if (owner[0]?.citizenId != null)
      rooms.push(userRoom('citizen', owner[0].citizenId));
    const engineers = await this.db.query<{ engineerId: number }[]>(
      'SELECT DISTINCT "engineerId" FROM engineer_assignment WHERE "complaintId" = $1 AND "engineerId" IS NOT NULL',
      [complaintId],
    );
    for (const e of engineers)
      rooms.push(userRoom('field_engineer', e.engineerId));
    return rooms;
  }

  /** Tells open pages that this complaint changed, so they reload it. */
  async pushUpdate(complaintId: number, type: string) {
    try {
      this.realtime.toMany(
        await this.audienceRooms(complaintId),
        'complaint:updated',
        { complaintId, type },
      );
    } catch (err) {
      this.logger.warn(`Could not push update: ${String(err)}`);
    }
  }

  async removeForComplaint(complaintId: number) {
    await this.events.delete({ complaintId });
  }

  /** Throws unless the actor may see this complaint: its citizen, an engineer on it, or staff. */
  async assertAccess(complaintId: number, actor: Actor) {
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
    return { citizenId: rows[0].citizenId };
  }

  /** Timeline, oldest first. Citizens see their own complaints; engineers the ones assigned to them. */
  async timeline(complaintId: number, actor: Actor) {
    await this.assertAccess(complaintId, actor);
    return this.events.find({
      where: { complaintId },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
  }

  // ── Complaint chat ─────────────────────────────────────────────────────

  async listMessages(complaintId: number, actor: Actor) {
    await this.assertAccess(complaintId, actor);
    return this.messages.find({
      where: { complaintId },
      order: { createdAt: 'ASC', id: 'ASC' },
      take: 500,
    });
  }

  async postMessage(complaintId: number, actor: Actor, body: string) {
    const { citizenId } = await this.assertAccess(complaintId, actor);
    const text = body.trim();
    if (!text) throw new ForbiddenException('Write a message first');
    const senderName = (await this.actorName(actor)) ?? 'Someone';
    const saved = await this.messages.save(
      this.messages.create({
        complaintId,
        senderRole: actor.role,
        senderId: actor.id,
        senderName,
        body: text,
      }),
    );

    this.realtime.toMany(
      await this.audienceRooms(complaintId),
      'chat:message',
      { complaintId, message: saved },
    );

    // Notify the other side once per unread thread
    const title = `New message on complaint #${complaintId}`;
    const preview = `${senderName}: ${text.length > 140 ? `${text.slice(0, 140)}…` : text}`;
    const unread = (role: Role, id: number) =>
      this.notifications.count({
        where: { recipientRole: role, recipientId: id, title, read: false },
      });
    if (
      citizenId != null &&
      !(actor.role === 'citizen' && actor.id === citizenId)
    ) {
      if (!(await unread('citizen', citizenId))) {
        await this.notify(
          'citizen',
          citizenId,
          title,
          preview,
          complaintLink.citizen(complaintId),
        );
      }
    }
    const engineers = await this.db.query<
      { engineerId: number; assignmentId: number }[]
    >(
      `SELECT DISTINCT ON ("engineerId") "engineerId", "assignmentId" FROM engineer_assignment
        WHERE "complaintId" = $1 AND "engineerId" IS NOT NULL
        ORDER BY "engineerId", "assignmentId" DESC`,
      [complaintId],
    );
    for (const e of engineers) {
      if (actor.role === 'field_engineer' && actor.id === e.engineerId)
        continue;
      if (!(await unread('field_engineer', e.engineerId))) {
        await this.notify(
          'field_engineer',
          e.engineerId,
          title,
          preview,
          `/field-engineer/assignments/${e.assignmentId}`,
        );
      }
    }
    if (actor.role === 'citizen' || actor.role === 'field_engineer') {
      await this.notifyStaff(title, preview, complaintId, true);
    }
    return saved;
  }
}

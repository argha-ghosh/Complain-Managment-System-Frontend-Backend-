import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../account/audit.service';
import { dhakaToday, nextPriority } from '../citizen/priority';

type Row = {
  id: number;
  title: string;
  priority: string;
  dueDate: string;
  citizenId: number | null;
};

/**
 * Keeps deadlines honest without anyone watching:
 * - an open complaint past its fix-by date goes up one priority level (at most once a day),
 *   and staff and the assigned engineers are told; at Urgent, admins get a daily reminder;
 * - engineers get a reminder the day before a job is due.
 */
@Injectable()
export class EscalationService implements OnApplicationBootstrap {
  private readonly logger = new Logger('Escalation');
  private running = false;

  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly activity: ActivityService,
    private readonly audit: AuditService,
  ) {}

  get enabled() {
    return process.env.ESCALATION_ENABLED !== 'false';
  }

  onApplicationBootstrap() {
    // First pass shortly after start-up, then on the schedule
    setTimeout(() => void this.run(), 15_000).unref();
  }

  @Cron(CronExpression.EVERY_10_MINUTES)
  async run() {
    if (!this.enabled || this.running) return;
    this.running = true;
    try {
      const escalated = await this.escalateOverdue();
      const reminded = await this.remindDueTomorrow();
      if (escalated || reminded) {
        this.logger.log(
          `${escalated} overdue complaint(s) escalated, ${reminded} reminder(s) sent`,
        );
      }
    } catch (err) {
      this.logger.warn(`Escalation run failed: ${String(err)}`);
    } finally {
      this.running = false;
    }
  }

  private async engineersOn(complaintId: number): Promise<number[]> {
    const rows = await this.db.query<{ engineerId: number }[]>(
      `SELECT DISTINCT "engineerId" FROM engineer_assignment
        WHERE "complaintId" = $1 AND status <> 'Resolved' AND "engineerId" IS NOT NULL`,
      [complaintId],
    );
    return rows.map((r) => r.engineerId);
  }

  async escalateOverdue(): Promise<number> {
    const overdue = await this.db.query<Row[]>(
      `SELECT "complaintId" AS id, title, priority, to_char("dueDate", 'YYYY-MM-DD') AS "dueDate", "citizenId"
         FROM citizen_complaint
        WHERE status IN ('Pending', 'In Progress')
          AND "dueDate" IS NOT NULL AND "dueDate" < $1::date
          AND ("escalatedAt" IS NULL OR "escalatedAt" < now() - interval '23 hours')
        ORDER BY "dueDate" ASC
        LIMIT 200`,
      [dhakaToday()],
    );

    for (const c of overdue) {
      const raised = nextPriority(c.priority);
      // Claim the row first so two servers can't both escalate it
      const claimed = await this.db.query<unknown[]>(
        `UPDATE citizen_complaint
            SET "escalatedAt" = now() ${raised ? ', priority = $2' : ''}
          WHERE "complaintId" = $1 AND ("escalatedAt" IS NULL OR "escalatedAt" < now() - interval '23 hours')
          RETURNING 1`,
        raised ? [c.id, raised] : [c.id],
      );
      if (!claimed.length) continue;

      const what = raised
        ? `Past its fix-by date (${c.dueDate}) — priority raised from ${c.priority} to ${raised}.`
        : `Still open ${c.dueDate ? `after its fix-by date (${c.dueDate})` : ''} at Urgent priority.`;
      await this.activity.log(c.id, 'escalated', what, null);
      await this.activity.notifyStaff(
        `Overdue: complaint #${c.id}`,
        `"${c.title}" — ${what}`,
        c.id,
      );
      for (const engineerId of await this.engineersOn(c.id)) {
        await this.activity.notify(
          'field_engineer',
          engineerId,
          `Overdue job: complaint #${c.id}`,
          `"${c.title}" is past its fix-by date (${c.dueDate}). Please update its status.`,
          `/field-engineer/dashboard`,
        );
      }
      await this.audit.record(
        'complaint_escalated',
        { role: 'system' },
        `complaint #${c.id}`,
        what,
      );
    }
    return overdue.length;
  }

  async remindDueTomorrow(): Promise<number> {
    const due = await this.db.query<Row[]>(
      `SELECT "complaintId" AS id, title, priority, to_char("dueDate", 'YYYY-MM-DD') AS "dueDate", "citizenId"
         FROM citizen_complaint
        WHERE status IN ('Pending', 'In Progress')
          AND "dueDate" = $1::date AND "dueReminderAt" IS NULL
        LIMIT 200`,
      [dhakaToday(1)],
    );
    for (const c of due) {
      await this.db.query(
        `UPDATE citizen_complaint SET "dueReminderAt" = now() WHERE "complaintId" = $1`,
        [c.id],
      );
      const engineers = await this.engineersOn(c.id);
      if (engineers.length) {
        for (const engineerId of engineers) {
          await this.activity.notify(
            'field_engineer',
            engineerId,
            `Due tomorrow: complaint #${c.id}`,
            `"${c.title}" (${c.priority}) should be fixed by ${c.dueDate}.`,
            `/field-engineer/dashboard`,
          );
        }
      } else {
        // Nobody is on it yet: remind the people who assign work
        await this.activity.notifyStaff(
          `Due tomorrow, not assigned: #${c.id}`,
          `"${c.title}" (${c.priority}) should be fixed by ${c.dueDate} and has no engineer yet.`,
          c.id,
        );
      }
    }
    return due.length;
  }
}

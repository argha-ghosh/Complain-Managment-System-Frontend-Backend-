import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import {
  RegisterCitizenDto,
  LoginCitizenDto,
  CreateCitizenComplaintDto,
  UpdateComplaintStatusDto,
  CreateFeedbackDto,
  UpdatePriorityDto,
} from './DTO/citizen.dto';
import { CitizenEntity } from './Entity/citizen.entity';
import { CitizenComplaintEntity } from './Entity/citizen-complaint.entity';
import { FeedbackEntity } from './Entity/feedback.entity';
import { requireEnvValue } from '../common/jwt-secret';
import { ComplaintUpvoteEntity } from './Entity/complaint-upvote.entity';
import { ActivityService, complaintLink } from '../activity/activity.service';
import type { Actor } from '../activity/any-user.guard';
import { SecurityService } from '../account/security.service';
import { AccountService } from '../account/account.service';
import { AuditService } from '../account/audit.service';
import { AiService } from '../ai/ai.service';
import { defaultDueDate, defaultDueDateFrom } from './priority';

@Injectable()
export class CitizenService {
  constructor(
    @InjectRepository(CitizenEntity)
    private readonly citizenRepository: Repository<CitizenEntity>,

    @InjectRepository(CitizenComplaintEntity)
    private readonly complaintRepository: Repository<CitizenComplaintEntity>,

    @InjectRepository(FeedbackEntity)
    private readonly feedbackRepository: Repository<FeedbackEntity>,

    @InjectRepository(ComplaintUpvoteEntity)
    private readonly upvoteRepository: Repository<ComplaintUpvoteEntity>,

    private readonly activity: ActivityService,

    @InjectDataSource() private readonly db: DataSource,

    private readonly security: SecurityService,
    private readonly account: AccountService,
    private readonly audit: AuditService,
    private readonly ai: AiService,
  ) {}

  /** Complaints query with the upvote count filled in */
  private complaintQuery(alias = 'c') {
    return this.complaintRepository
      .createQueryBuilder(alias)
      .loadRelationCountAndMap(`${alias}.upvoteCount`, `${alias}.upvotes`);
  }

  private sanitizeCitizen(citizen: CitizenEntity): Partial<CitizenEntity> {
    const safeCitizen: Partial<CitizenEntity> = { ...citizen };
    delete safeCitizen.password;
    return safeCitizen;
  }

  // ── Step 1: Register

  async register(dto: RegisterCitizenDto): Promise<{ message: string }> {
    const normalized = dto.email.trim().toLowerCase();

    const existing = await this.citizenRepository.findOne({
      where: { email: normalized },
    });
    if (existing) {
      throw new HttpException('Email already registered', HttpStatus.CONFLICT);
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const citizen = this.citizenRepository.create({
      name: dto.name,
      email: normalized,
      password: hashedPassword,
      phone: dto.phone,
      nid: dto.nid,
    });

    const saved = await this.citizenRepository.save(citizen);
    await this.audit.record(
      'account_created',
      { role: 'citizen', id: saved.id, name: saved.name },
      saved.email,
    );
    const sent = await this.account.sendVerification({
      role: 'citizen',
      id: saved.id,
      name: saved.name,
      email: saved.email,
      emailVerified: false,
    });
    return {
      message: sent
        ? `Account created. We sent a confirmation link to ${saved.email}.`
        : 'Citizen registered successfully',
    };
  }

  // ── Step 2: Login

  async login(
    dto: LoginCitizenDto,
  ): Promise<{ token: string; citizen: Partial<CitizenEntity> }> {
    const normalized = dto.email.trim().toLowerCase();

    const citizen = await this.citizenRepository
      .createQueryBuilder('c')
      .addSelect('c.password') // password is select:false
      .where('c.email = :email', { email: normalized })
      .getOne();
    if (!citizen) {
      throw new HttpException(
        'Invalid email or password',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const record = {
      role: 'citizen' as const,
      id: citizen.id,
      name: citizen.name,
      email: citizen.email,
    };
    await this.security.assertNotLocked('citizen', record.id);

    if (!citizen.password) {
      throw new HttpException(
        'This account signs in with Google. Use "Continue with Google", or reset your password to set one.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const isMatch = await bcrypt.compare(dto.password, citizen.password);
    if (!isMatch) {
      await this.security.loginFailed(record);
      throw new HttpException(
        'Invalid email or password',
        HttpStatus.UNAUTHORIZED,
      );
    }
    await this.security.loginSucceeded(record);

    const token = jwt.sign(
      { id: citizen.id, email: citizen.email, role: 'citizen' },
      requireEnvValue('JWT_SECRET'),
      { expiresIn: '7d' },
    );

    return { token, citizen: this.sanitizeCitizen(citizen) };
  }

  // ── Step 3: Get Citizen Profile

  async getProfile(id: number): Promise<Partial<CitizenEntity>> {
    const citizen = await this.citizenRepository.findOne({
      where: { id },
      relations: ['complaints', 'feedbacks'],
    });
    if (!citizen) {
      throw new HttpException(
        `Citizen with ID ${id} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    return this.sanitizeCitizen(citizen);
  }

  // ── Step 4: Submit Complaint

  async createComplaint(
    dto: CreateCitizenComplaintDto,
    imageUrl?: string,
  ): Promise<CitizenComplaintEntity> {
    // Validate citizen exists if citizenId provided
    if (dto.citizenId) {
      await this.account.assertCitizenVerified(dto.citizenId);
      const citizen = await this.citizenRepository.findOneBy({
        id: dto.citizenId,
      });
      if (!citizen) {
        throw new HttpException(
          `Citizen with ID ${dto.citizenId} not found`,
          HttpStatus.NOT_FOUND,
        );
      }
    }

    const complaint = this.complaintRepository.create({
      corporation: dto.corporation,
      zone: dto.zone,
      ward: dto.ward,
      title: dto.title,
      description: dto.description,
      imageUrl: imageUrl ?? undefined,
      status: 'Pending',
      citizenId: dto.citizenId,
      latitude: dto.latitude ?? null,
      longitude: dto.longitude ?? null,
      // Every report gets a target date; AI triage or staff may change it
      priority: 'Medium',
      dueDate: defaultDueDate('Medium'),
    });

    const saved = await this.complaintRepository.save(complaint);
    const id = saved.complaintId;
    const citizen: Actor | null = dto.citizenId
      ? { role: 'citizen', id: dto.citizenId }
      : null;
    await this.activity.log(
      id,
      'created',
      `Reported in ${dto.zone}, ${dto.ward}`,
      citizen,
    );
    await this.activity.notify(
      'citizen',
      dto.citizenId,
      `Report #${id} received`,
      `We received "${dto.title}". A zone officer will review it soon. You can follow it any time with tracking number #${id}.`,
      complaintLink.citizen(id),
    );
    await this.activity.notifyStaff(
      `New complaint #${id}`,
      `${dto.title} — ${dto.zone}, ${dto.ward}`,
      id,
    );
    // Category, priority and a summary for staff (runs in the background)
    void this.ai.triageComplaint(id);
    return saved;
  }

  // ── Step 5: Track Complaint by ID

  async trackComplaint(complaintId: number): Promise<CitizenComplaintEntity> {
    // Public endpoint — don't include the citizen's personal details
    const complaint = await this.complaintQuery()
      .leftJoinAndSelect('c.feedback', 'feedback')
      .where('c.complaintId = :complaintId', { complaintId })
      .getOne();
    if (!complaint) {
      throw new HttpException(
        `Complaint with ID ${complaintId} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    return complaint;
  }

  // ── Step 6: Get All Complaints by Citizen

  async getMyComplaints(citizenId: number): Promise<CitizenComplaintEntity[]> {
    return await this.complaintQuery()
      .leftJoinAndSelect('c.feedback', 'feedback')
      .where('c.citizenId = :citizenId', { citizenId })
      .orderBy('c.createdAt', 'DESC')
      .getMany();
  }

  // ── Public statistics for the landing page (no personal data)

  async getPublicStats(): Promise<object> {
    const byStatus = await this.complaintRepository
      .createQueryBuilder('c')
      .select('c.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy('c.status')
      .getRawMany<{ status: string; count: string }>();
    const count = (s: string) =>
      Number(byStatus.find((r) => r.status === s)?.count ?? 0);

    const areas = await this.complaintRepository
      .createQueryBuilder('c')
      .select('COUNT(DISTINCT (c.corporation, c.zone, c.ward))', 'n')
      .getRawOne<{ n: string }>();
    const rating = await this.feedbackRepository
      .createQueryBuilder('f')
      .select('AVG(f.rating)', 'avg')
      .getRawOne<{ avg: string | null }>();

    return {
      total: byStatus.reduce((sum, r) => sum + Number(r.count), 0),
      pending: count('Pending'),
      inProgress: count('In Progress'),
      resolved: count('Resolved'),
      areas: Number(areas?.n ?? 0),
      averageRating: rating?.avg
        ? Math.round(Number(rating.avg) * 10) / 10
        : null,
    };
  }

  // ── All citizen complaints (Officer / Admin use), newest first

  async getAllComplaints(): Promise<CitizenComplaintEntity[]> {
    return await this.complaintQuery()
      .leftJoinAndSelect('c.citizen', 'citizen')
      .leftJoinAndSelect('c.feedback', 'feedback')
      .orderBy('c.createdAt', 'DESC')
      .getMany();
  }

  // Throws unless the complaint exists and belongs to this citizen
  async assertOwnComplaint(
    complaintId: number,
    citizenId: number,
  ): Promise<CitizenComplaintEntity> {
    const complaint = await this.complaintRepository.findOneBy({ complaintId });
    if (!complaint) {
      throw new HttpException(
        `Complaint with ID ${complaintId} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    if (complaint.citizenId !== citizenId) {
      throw new HttpException(
        'This complaint does not belong to you',
        HttpStatus.FORBIDDEN,
      );
    }
    return complaint;
  }

  // ── Step 7: Update Complaint Status (Admin/Officer use)

  async updateComplaintStatus(
    complaintId: number,
    dto: UpdateComplaintStatusDto,
    actor?: Actor | null,
  ): Promise<{ message: string }> {
    const complaint = await this.complaintRepository.findOneBy({ complaintId });
    if (!complaint) {
      throw new HttpException(
        `Complaint with ID ${complaintId} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    const previous = complaint.status;
    complaint.status = dto.status;
    complaint.resolvedAt =
      dto.status === 'Resolved' ? (complaint.resolvedAt ?? new Date()) : null;
    await this.complaintRepository.save(complaint);
    if (previous !== dto.status) {
      await this.activity.log(
        complaintId,
        'status',
        `Status changed from ${previous} to ${dto.status}`,
        actor,
      );
      await this.activity.notify(
        'citizen',
        complaint.citizenId,
        `Report #${complaintId}: ${dto.status}`,
        dto.status === 'Resolved'
          ? `"${complaint.title}" is fixed. Tell us how the repair went.`
          : `"${complaint.title}" is now ${dto.status}.`,
        complaintLink.citizen(complaintId),
      );
    }
    return {
      message: `Complaint ${complaintId} status updated to "${dto.status}"`,
    };
  }

  // ── Step 8: Delete Complaint

  async deleteComplaint(complaintId: number): Promise<{ message: string }> {
    const complaint = await this.complaintRepository.findOneBy({ complaintId });
    if (!complaint) {
      throw new HttpException(
        `Complaint with ID ${complaintId} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    await this.complaintRepository.delete(complaintId);
    await this.activity.removeForComplaint(complaintId);
    return { message: `Complaint with ID ${complaintId} deleted successfully` };
  }

  // ── Step 9: Give Feedback

  async createFeedback(dto: CreateFeedbackDto): Promise<FeedbackEntity> {
    // Check complaint exists
    const complaint = await this.complaintRepository.findOneBy({
      complaintId: dto.complaintId,
    });
    if (!complaint) {
      throw new HttpException(
        `Complaint with ID ${dto.complaintId} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    // Only allow feedback if complaint is Resolved
    if (complaint.status !== 'Resolved') {
      throw new HttpException(
        'Feedback can only be given after complaint is Resolved',
        HttpStatus.BAD_REQUEST,
      );
    }

    // Check if feedback already exists for this complaint
    const existing = await this.feedbackRepository.findOneBy({
      complaintId: dto.complaintId,
    });
    if (existing) {
      throw new HttpException(
        `Feedback already submitted for complaint ID ${dto.complaintId}`,
        HttpStatus.CONFLICT,
      );
    }

    const feedback = this.feedbackRepository.create({
      rating: dto.rating,
      comment: dto.comment,
      complaintId: dto.complaintId,
      citizenId: dto.citizenId,
    });

    const saved = await this.feedbackRepository.save(feedback);
    const stars = `${dto.rating}/5`;
    await this.activity.log(
      dto.complaintId,
      'feedback',
      `Citizen rated the repair ${stars}${dto.comment ? `: "${dto.comment}"` : ''}`,
      dto.citizenId ? { role: 'citizen', id: dto.citizenId } : null,
    );
    const engineers = await this.db.query<
      { engineerId: number; assignmentId: number }[]
    >(
      'SELECT "engineerId", "assignmentId" FROM engineer_assignment WHERE "complaintId" = $1',
      [dto.complaintId],
    );
    for (const e of engineers) {
      await this.activity.notify(
        'field_engineer',
        e.engineerId,
        `Your repair was rated ${stars}`,
        `Complaint #${dto.complaintId}: "${complaint.title}"`,
        `/field-engineer/assignments/${e.assignmentId}`,
      );
    }
    return saved;
  }

  // ── Priority and deadline (officer / admin)

  async updatePriority(
    complaintId: number,
    dto: UpdatePriorityDto,
    actor?: Actor | null,
  ) {
    const complaint = await this.complaintRepository.findOneBy({ complaintId });
    if (!complaint) {
      throw new HttpException(
        `Complaint with ID ${complaintId} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    const changes: string[] = [];
    if (complaint.priority !== dto.priority)
      changes.push(`priority set to ${dto.priority}`);
    if (
      dto.dueDate !== undefined &&
      (complaint.dueDate ?? null) !== (dto.dueDate ?? null)
    ) {
      changes.push(dto.dueDate ? `due by ${dto.dueDate}` : 'deadline removed');
    }
    // No deadline yet: use the default for the new priority
    if (dto.dueDate === undefined && !complaint.dueDate) {
      complaint.dueDate = defaultDueDate(dto.priority);
      changes.push(`due by ${complaint.dueDate}`);
    }
    // Deadline still the automatic one for the old priority: move it with the priority
    else if (
      dto.dueDate === undefined &&
      complaint.priority !== dto.priority &&
      complaint.dueDate ===
        defaultDueDateFrom(complaint.priority, complaint.createdAt)
    ) {
      complaint.dueDate = defaultDueDateFrom(dto.priority, complaint.createdAt);
      changes.push(`due by ${complaint.dueDate}`);
    }
    complaint.priority = dto.priority;
    if (dto.dueDate !== undefined) complaint.dueDate = dto.dueDate;
    if (changes.length) {
      // A new decision restarts the overdue clock and the reminder
      complaint.escalatedAt = null;
      complaint.dueReminderAt = null;
    }
    await this.complaintRepository.save(complaint);
    if (changes.length) {
      const text = changes.join(', ');
      await this.activity.log(
        complaintId,
        'priority',
        text.charAt(0).toUpperCase() + text.slice(1),
        actor,
      );
    }
    return {
      message: 'Priority updated',
      priority: complaint.priority,
      dueDate: complaint.dueDate,
    };
  }

  // ── "Me too" upvotes

  async toggleUpvote(complaintId: number, citizenId: number) {
    const complaint = await this.complaintRepository.findOneBy({ complaintId });
    if (!complaint) {
      throw new HttpException(
        `Complaint with ID ${complaintId} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    if (complaint.citizenId === citizenId) {
      throw new HttpException(
        'You reported this problem yourself',
        HttpStatus.BAD_REQUEST,
      );
    }
    const existing = await this.upvoteRepository.findOneBy({
      complaintId,
      citizenId,
    });
    if (existing) {
      await this.upvoteRepository.delete(existing.id);
    } else {
      if (complaint.status === 'Resolved' || complaint.status === 'Rejected') {
        throw new HttpException(
          'This problem is already closed',
          HttpStatus.BAD_REQUEST,
        );
      }
      await this.upvoteRepository.insert({ complaintId, citizenId });
      await this.activity.notifyOnce(
        'citizen',
        complaint.citizenId,
        `Others are affected too`,
        `Another citizen reported the same problem as your report #${complaintId}.`,
        complaintLink.citizen(complaintId),
      );
    }
    const count = await this.upvoteRepository.countBy({ complaintId });
    return { upvoted: !existing, count };
  }

  async myUpvotes(citizenId: number): Promise<number[]> {
    const rows = await this.upvoteRepository.find({
      where: { citizenId },
      select: { complaintId: true },
    });
    return rows.map((r) => r.complaintId);
  }

  // ── Public map / nearby reports (no personal data)

  async publicComplaints(filter: {
    corporation?: string;
    zone?: string;
    ward?: string;
    open?: boolean;
  }) {
    const q = this.complaintQuery()
      .select([
        'c.complaintId',
        'c.title',
        'c.status',
        'c.corporation',
        'c.zone',
        'c.ward',
        'c.latitude',
        'c.longitude',
        'c.imageUrl',
        'c.priority',
        'c.createdAt',
      ])
      .orderBy('c.createdAt', 'DESC')
      .take(500);
    const hasArea = filter.corporation || filter.zone || filter.ward;
    if (!hasArea)
      q.andWhere('c.latitude IS NOT NULL AND c.longitude IS NOT NULL');
    if (filter.corporation)
      q.andWhere('c.corporation = :corporation', {
        corporation: filter.corporation,
      });
    if (filter.zone) q.andWhere('c.zone = :zone', { zone: filter.zone });
    if (filter.ward) q.andWhere('c.ward = :ward', { ward: filter.ward });
    if (filter.open) q.andWhere("c.status NOT IN ('Resolved', 'Rejected')");
    return await q.getMany();
  }

  // ── Analytics (officer / admin)

  async analytics() {
    const n = (v: unknown) => Number(v ?? 0);
    const [
      byMonth,
      byZone,
      byStatus,
      byPriority,
      resolution,
      overdue,
      engineers,
      topUpvoted,
      points,
      byCategory,
    ] = await Promise.all([
      this.db.query<{ month: string; created: string; resolved: string }[]>(`
        WITH months AS (
          SELECT generate_series(date_trunc('month', now()) - interval '11 months', date_trunc('month', now()), interval '1 month') AS m
        )
        SELECT to_char(m, 'YYYY-MM') AS month,
          (SELECT COUNT(*) FROM citizen_complaint c WHERE date_trunc('month', c."createdAt") = m) AS created,
          (SELECT COUNT(*) FROM citizen_complaint c WHERE date_trunc('month', c."resolvedAt") = m) AS resolved
        FROM months ORDER BY m`),
      this.db.query<
        {
          corporation: string;
          zone: string;
          total: string;
          open: string;
          resolved: string;
        }[]
      >(`
        SELECT corporation, zone, COUNT(*) AS total,
          COUNT(*) FILTER (WHERE status NOT IN ('Resolved','Rejected')) AS open,
          COUNT(*) FILTER (WHERE status = 'Resolved') AS resolved
        FROM citizen_complaint GROUP BY corporation, zone ORDER BY total DESC`),
      this.db.query<{ status: string; count: string }[]>(
        'SELECT status, COUNT(*) AS count FROM citizen_complaint GROUP BY status',
      ),
      this.db.query<{ priority: string; count: string }[]>(`
        SELECT priority, COUNT(*) AS count FROM citizen_complaint
        WHERE status NOT IN ('Resolved','Rejected') GROUP BY priority`),
      this.db.query<{ hours: string | null; fixed: string }[]>(`
        SELECT AVG(EXTRACT(EPOCH FROM ("resolvedAt" - "createdAt")) / 3600) AS hours, COUNT(*) AS fixed
        FROM citizen_complaint WHERE "resolvedAt" IS NOT NULL`),
      this.db.query<{ count: string }[]>(`
        SELECT COUNT(*) AS count FROM citizen_complaint
        WHERE "dueDate" < CURRENT_DATE AND status NOT IN ('Resolved','Rejected')`),
      this.db.query<
        {
          id: number;
          name: string;
          assigned: string;
          resolved: string;
          rating: string | null;
        }[]
      >(`
        SELECT e.id, e.name,
          COUNT(a."assignmentId") AS assigned,
          COUNT(a."assignmentId") FILTER (WHERE a.status = 'Resolved') AS resolved,
          AVG(f.rating) AS rating
        FROM field_engineer e
        LEFT JOIN engineer_assignment a ON a."engineerId" = e.id
        LEFT JOIN feedback f ON f."complaintId" = a."complaintId"
        GROUP BY e.id, e.name ORDER BY resolved DESC, assigned DESC`),
      this.db.query<
        {
          complaintId: number;
          title: string;
          zone: string;
          ward: string;
          status: string;
          upvotes: string;
        }[]
      >(`
        SELECT c."complaintId", c.title, c.zone, c.ward, c.status, COUNT(u.id) AS upvotes
        FROM citizen_complaint c JOIN complaint_upvote u ON u."complaintId" = c."complaintId"
        WHERE c.status NOT IN ('Resolved','Rejected')
        GROUP BY c."complaintId" ORDER BY upvotes DESC LIMIT 5`),
      // Pinned complaints for the heatmap
      this.db.query<
        { lat: number; lng: number; status: string; priority: string }[]
      >(`
        SELECT latitude AS lat, longitude AS lng, status, priority
        FROM citizen_complaint
        WHERE latitude IS NOT NULL AND longitude IS NOT NULL
        ORDER BY "createdAt" DESC LIMIT 5000`),
      this.db.query<{ category: string | null; count: string }[]>(`
        SELECT category, COUNT(*) AS count FROM citizen_complaint
        WHERE status NOT IN ('Resolved','Rejected') GROUP BY category ORDER BY count DESC`),
    ]);
    return {
      byMonth: byMonth.map((r) => ({
        month: r.month,
        created: n(r.created),
        resolved: n(r.resolved),
      })),
      byZone: byZone.map((r) => ({
        corporation: r.corporation,
        zone: r.zone,
        total: n(r.total),
        open: n(r.open),
        resolved: n(r.resolved),
      })),
      byStatus: Object.fromEntries(byStatus.map((r) => [r.status, n(r.count)])),
      byPriority: Object.fromEntries(
        byPriority.map((r) => [r.priority ?? 'Medium', n(r.count)]),
      ),
      averageResolutionHours:
        resolution[0]?.hours != null
          ? Math.round(n(resolution[0].hours) * 10) / 10
          : null,
      resolvedCount: n(resolution[0]?.fixed),
      overdue: n(overdue[0]?.count),
      engineers: engineers.map((e) => ({
        id: e.id,
        name: e.name,
        assigned: n(e.assigned),
        resolved: n(e.resolved),
        rating: e.rating != null ? Math.round(n(e.rating) * 10) / 10 : null,
      })),
      topUpvoted: topUpvoted.map((t) => ({ ...t, upvotes: n(t.upvotes) })),
      points: points.map((p) => ({
        lat: Number(p.lat),
        lng: Number(p.lng),
        open: p.status !== 'Resolved' && p.status !== 'Rejected',
        priority: p.priority,
      })),
      byCategory: byCategory.map((c) => ({
        category: c.category ?? 'Not sorted yet',
        count: n(c.count),
      })),
      escalation: { enabled: process.env.ESCALATION_ENABLED !== 'false' },
      aiEnabled: this.ai.enabled,
    };
  }

  // ── Public transparency numbers (no personal data), cached for a minute
  private transparencyCache: { at: number; data: object } | null = null;

  async transparency(): Promise<object> {
    if (
      this.transparencyCache &&
      Date.now() - this.transparencyCache.at < 60_000
    ) {
      return this.transparencyCache.data;
    }
    const n = (v: unknown) => Number(v ?? 0);
    const round1 = (v: unknown) =>
      v == null ? null : Math.round(Number(v) * 10) / 10;
    const [totals, byMonth, byZone, byCategory, rating] = await Promise.all([
      this.db.query<Record<string, string | null>[]>(`
        SELECT COUNT(*) AS total,
          COUNT(*) FILTER (WHERE status = 'Resolved') AS resolved,
          COUNT(*) FILTER (WHERE status = 'Rejected') AS rejected,
          COUNT(*) FILTER (WHERE status IN ('Pending','In Progress')) AS open,
          COUNT(*) FILTER (WHERE status IN ('Pending','In Progress') AND "dueDate" < CURRENT_DATE) AS overdue,
          AVG(EXTRACT(EPOCH FROM ("resolvedAt" - "createdAt")) / 3600) FILTER (WHERE "resolvedAt" IS NOT NULL) AS "avgHours",
          percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM ("resolvedAt" - "createdAt")) / 3600)
            FILTER (WHERE "resolvedAt" IS NOT NULL) AS "medianHours",
          COUNT(*) FILTER (WHERE "resolvedAt" IS NOT NULL AND "dueDate" IS NOT NULL) AS "withDeadline",
          COUNT(*) FILTER (WHERE "resolvedAt" IS NOT NULL AND "dueDate" IS NOT NULL AND "resolvedAt"::date <= "dueDate") AS "onTime",
          (SELECT COUNT(*) FROM complaint_upvote) AS "meToo"
        FROM citizen_complaint`),
      this.db.query<{ month: string; created: string; resolved: string }[]>(`
        WITH months AS (
          SELECT generate_series(date_trunc('month', now()) - interval '11 months', date_trunc('month', now()), interval '1 month') AS m
        )
        SELECT to_char(m, 'YYYY-MM') AS month,
          (SELECT COUNT(*) FROM citizen_complaint c WHERE date_trunc('month', c."createdAt") = m) AS created,
          (SELECT COUNT(*) FROM citizen_complaint c WHERE date_trunc('month', c."resolvedAt") = m) AS resolved
        FROM months ORDER BY m`),
      this.db.query<Record<string, string | null>[]>(`
        SELECT corporation, zone, COUNT(*) AS total,
          COUNT(*) FILTER (WHERE status = 'Resolved') AS resolved,
          COUNT(*) FILTER (WHERE status = 'Rejected') AS rejected,
          COUNT(*) FILTER (WHERE status IN ('Pending','In Progress')) AS open,
          COUNT(*) FILTER (WHERE status IN ('Pending','In Progress') AND "dueDate" < CURRENT_DATE) AS overdue,
          AVG(EXTRACT(EPOCH FROM ("resolvedAt" - "createdAt")) / 3600) FILTER (WHERE "resolvedAt" IS NOT NULL) AS "avgHours"
        FROM citizen_complaint GROUP BY corporation, zone ORDER BY corporation, zone`),
      this.db.query<{ category: string | null; count: string }[]>(`
        SELECT category, COUNT(*) AS count FROM citizen_complaint GROUP BY category ORDER BY count DESC`),
      this.db.query<{ avg: string | null; count: string }[]>(
        'SELECT AVG(rating) AS avg, COUNT(*) AS count FROM feedback',
      ),
    ]);
    const t = totals[0] ?? {};
    const decided = n(t.total) - n(t.rejected);
    const data = {
      total: n(t.total),
      resolved: n(t.resolved),
      open: n(t.open),
      rejected: n(t.rejected),
      overdue: n(t.overdue),
      resolutionRate:
        decided > 0 ? Math.round((n(t.resolved) / decided) * 1000) / 10 : null,
      averageFixHours: round1(t.avgHours),
      medianFixHours: round1(t.medianHours),
      onTimeRate:
        n(t.withDeadline) > 0
          ? Math.round((n(t.onTime) / n(t.withDeadline)) * 1000) / 10
          : null,
      meToo: n(t.meToo),
      averageRating: round1(rating[0]?.avg),
      ratings: n(rating[0]?.count),
      byMonth: byMonth.map((r) => ({
        month: r.month,
        created: n(r.created),
        resolved: n(r.resolved),
      })),
      byZone: byZone.map((z) => {
        const zDecided = n(z.total) - n(z.rejected);
        return {
          corporation: z.corporation,
          zone: z.zone,
          total: n(z.total),
          resolved: n(z.resolved),
          open: n(z.open),
          overdue: n(z.overdue),
          resolutionRate:
            zDecided > 0
              ? Math.round((n(z.resolved) / zDecided) * 1000) / 10
              : null,
          averageFixHours: round1(z.avgHours),
        };
      }),
      byCategory: byCategory.map((c) => ({
        category: c.category ?? 'Not sorted yet',
        count: n(c.count),
      })),
      updatedAt: new Date().toISOString(),
    };
    this.transparencyCache = { at: Date.now(), data };
    return data;
  }

  // ── Step 10: Get Feedback by Complaint

  async getFeedbackByComplaint(complaintId: number): Promise<FeedbackEntity> {
    const feedback = await this.feedbackRepository.findOne({
      where: { complaintId },
      relations: ['citizen', 'complaint'],
    });
    if (!feedback) {
      throw new HttpException(
        `No feedback found for complaint ID ${complaintId}`,
        HttpStatus.NOT_FOUND,
      );
    }
    return feedback;
  }

  // ── Step 11: Get Location Tree
  // Static location data — replace with DB table later if needed

  getLocationTree(): object {
    return {
      corporations: [
        {
          name: 'Dhaka North City Corporation',
          zones: [
            {
              name: 'Zone-1',
              wards: ['Ward-1', 'Ward-2', 'Ward-3', 'Ward-4', 'Ward-5'],
            },
            {
              name: 'Zone-2',
              wards: ['Ward-6', 'Ward-7', 'Ward-8', 'Ward-9', 'Ward-10'],
            },
            {
              name: 'Zone-3',
              wards: ['Ward-11', 'Ward-12', 'Ward-13', 'Ward-14', 'Ward-15'],
            },
            {
              name: 'Zone-4',
              wards: ['Ward-16', 'Ward-17', 'Ward-18', 'Ward-19', 'Ward-20'],
            },
          ],
        },
        {
          name: 'Dhaka South City Corporation',
          zones: [
            {
              name: 'Zone-1',
              wards: ['Ward-1', 'Ward-2', 'Ward-3', 'Ward-4', 'Ward-5'],
            },
            {
              name: 'Zone-2',
              wards: ['Ward-6', 'Ward-7', 'Ward-8', 'Ward-9', 'Ward-10'],
            },
            {
              name: 'Zone-3',
              wards: ['Ward-11', 'Ward-12', 'Ward-13', 'Ward-14', 'Ward-15'],
            },
          ],
        },
        {
          name: 'Chattogram City Corporation',
          zones: [
            { name: 'Zone-1', wards: ['Ward-1', 'Ward-2', 'Ward-3', 'Ward-4'] },
            { name: 'Zone-2', wards: ['Ward-5', 'Ward-6', 'Ward-7', 'Ward-8'] },
          ],
        },
      ],
    };
  }

  // ── Helper: Find citizen by email (for auth module use)

  async findByEmail(email: string): Promise<CitizenEntity | null> {
    const normalized = email.trim().toLowerCase();
    return await this.citizenRepository
      .createQueryBuilder('c')
      .where('LOWER(TRIM(c.email)) = :email', { email: normalized })
      .getOne();
  }
}

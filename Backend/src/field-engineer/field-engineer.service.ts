import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';

import { FieldEngineerEntity } from './Entity/field-engineer.entity';
import { EngineerAssignmentEntity } from './Entity/engineer-assignment.entity';
import { RepairPhotoEntity } from './Entity/repair-photo.entity';
import { EngineerCommentEntity } from './Entity/engineer-comment.entity';
import { CitizenComplaintEntity } from '../citizen/Entity/citizen-complaint.entity';
import {
  RegisterEngineerDto,
  LoginEngineerDto,
  AssignComplaintDto,
  AddCommentDto,
  UpdateAssignmentStatusDto,
} from './DTO/field-engineer.dto';
import { requireEnvValue } from '../common/jwt-secret';
import { ActivityService, complaintLink } from '../activity/activity.service';
import { SecurityService } from '../account/security.service';
import type { Actor } from '../activity/any-user.guard';
import { SAME_PHOTO_MAX_DISTANCE, hashDistance } from '../common/photo-hash';
import { PROOF_RADIUS_M, metresBetween } from '../common/geo';

export type PhotoKind = 'before' | 'progress' | 'after';

export type PhotoMeta = {
  kind: PhotoKind;
  hash: string | null;
  location: { lat: number; lng: number; source: 'photo' | 'device' } | null;
};

/** Thrown when an upload breaks a proof rule; the caller deletes the file. */
export class PhotoRejected extends HttpException {
  constructor(message: string) {
    super(message, HttpStatus.BAD_REQUEST);
  }
}

@Injectable()
export class FieldEngineerService {
  constructor(
    @InjectRepository(FieldEngineerEntity)
    private readonly engineerRepository: Repository<FieldEngineerEntity>,

    @InjectRepository(EngineerAssignmentEntity)
    private readonly assignmentRepository: Repository<EngineerAssignmentEntity>,

    @InjectRepository(RepairPhotoEntity)
    private readonly photoRepository: Repository<RepairPhotoEntity>,

    @InjectRepository(EngineerCommentEntity)
    private readonly commentRepository: Repository<EngineerCommentEntity>,

    @InjectRepository(CitizenComplaintEntity)
    private readonly citizenComplaintRepository: Repository<CitizenComplaintEntity>,

    private readonly activity: ActivityService,
    private readonly security: SecurityService,
  ) {}

  private sanitizeEngineer(
    engineer: FieldEngineerEntity,
  ): Partial<FieldEngineerEntity> {
    const safeEngineer: Partial<FieldEngineerEntity> = { ...engineer };
    delete safeEngineer.password;
    return safeEngineer;
  }

  // ── Register
  async register(dto: RegisterEngineerDto): Promise<{ message: string }> {
    const normalized = dto.email.trim().toLowerCase();

    const existing = await this.engineerRepository.findOne({
      where: { email: normalized },
    });
    if (existing) {
      throw new HttpException('Email already registered', HttpStatus.CONFLICT);
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);
    const engineer = this.engineerRepository.create({
      name: dto.name,
      email: normalized,
      password: hashedPassword,
      phone: dto.phone,
      specialization: dto.specialization,
    });

    await this.engineerRepository.save(engineer);
    return { message: 'Field Engineer registered successfully' };
  }

  // ── Login
  async login(
    dto: LoginEngineerDto,
  ): Promise<{ token: string; engineer: Partial<FieldEngineerEntity> }> {
    const normalized = dto.email.trim().toLowerCase();

    const engineer = await this.engineerRepository
      .createQueryBuilder('e')
      .addSelect('e.password') // password is select:false
      .where('e.email = :email', { email: normalized })
      .getOne();
    if (!engineer) {
      throw new HttpException(
        'Invalid email or password',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const record = {
      role: 'field_engineer' as const,
      id: engineer.id,
      name: engineer.name,
      email: engineer.email,
    };
    await this.security.assertNotLocked('field_engineer', record.id);

    if (!engineer.password) {
      throw new HttpException(
        'This account signs in with Google. Use "Continue with Google", or reset your password to set one.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const isMatch = await bcrypt.compare(dto.password, engineer.password);
    if (!isMatch) {
      await this.security.loginFailed(record);
      throw new HttpException(
        'Invalid email or password',
        HttpStatus.UNAUTHORIZED,
      );
    }
    await this.security.loginSucceeded(record);

    const token = jwt.sign(
      { id: engineer.id, email: engineer.email, role: 'field_engineer' },
      requireEnvValue('JWT_SECRET'),
      { expiresIn: '7d' },
    );

    return { token, engineer: this.sanitizeEngineer(engineer) };
  }

  // ── Get All Engineers
  async getAllEngineers(): Promise<Partial<FieldEngineerEntity>[]> {
    const engineers = await this.engineerRepository.find();
    return engineers.map((engineer) => this.sanitizeEngineer(engineer));
  }

  // ── Get Engineer by ID
  async getEngineerById(id: number): Promise<Partial<FieldEngineerEntity>> {
    const engineer = await this.engineerRepository.findOne({
      where: { id },
      relations: ['assignments'],
    });
    if (!engineer) {
      throw new HttpException(
        `Engineer with ID ${id} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    return this.sanitizeEngineer(engineer);
  }

  // ── Assign Complaint to Engineer (Admin use)
  async assignComplaint(
    dto: AssignComplaintDto,
    actor?: Actor | null,
  ): Promise<EngineerAssignmentEntity> {
    const engineer = await this.engineerRepository.findOneBy({
      id: dto.engineerId,
    });
    if (!engineer) {
      throw new HttpException(
        `Engineer with ID ${dto.engineerId} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    const existing = await this.assignmentRepository.findOne({
      where: { engineerId: dto.engineerId, complaintId: dto.complaintId },
    });
    if (existing) {
      throw new HttpException(
        'This complaint is already assigned to this engineer',
        HttpStatus.CONFLICT,
      );
    }

    // Verify the citizen complaint exists before creating the assignment
    const complaint = await this.citizenComplaintRepository.findOneBy({
      complaintId: dto.complaintId,
    });
    if (!complaint) {
      throw new HttpException(
        `Citizen complaint with ID ${dto.complaintId} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    const assignment = this.assignmentRepository.create({
      engineerId: dto.engineerId,
      complaintId: dto.complaintId,
      notes: dto.notes,
      status: 'Assigned',
    });

    const saved = await this.assignmentRepository.save(assignment);

    // An assigned complaint is being worked on
    if (complaint.status === 'Pending') {
      await this.citizenComplaintRepository.update(
        { complaintId: dto.complaintId },
        { status: 'In Progress' },
      );
    }

    const id = dto.complaintId;
    await this.activity.log(
      id,
      'assigned',
      `Assigned to ${engineer.name}${dto.notes ? ` — "${dto.notes}"` : ''}`,
      actor,
    );
    if (complaint.status === 'Pending') {
      await this.activity.log(
        id,
        'status',
        'Status changed from Pending to In Progress',
        actor,
      );
    }
    await this.activity.notify(
      'field_engineer',
      engineer.id,
      `New job: complaint #${id}`,
      `${complaint.title} — ${complaint.zone}, ${complaint.ward}`,
      `/field-engineer/assignments/${saved.assignmentId}`,
    );
    await this.activity.notify(
      'citizen',
      complaint.citizenId,
      `Report #${id}: engineer assigned`,
      `An engineer is now assigned to "${complaint.title}".`,
      complaintLink.citizen(id),
    );
    return saved;
  }

  // ── View Assigned Complaints for an Engineer
  async getAssignedComplaints(
    engineerId: number,
  ): Promise<EngineerAssignmentEntity[]> {
    const engineer = await this.engineerRepository.findOneBy({
      id: engineerId,
    });
    if (!engineer) {
      throw new HttpException(
        `Engineer with ID ${engineerId} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    return await this.assignmentRepository.find({
      where: { engineerId },
      relations: ['complaint', 'photos', 'comments'],
      order: { createdAt: 'DESC' },
    });
  }

  // ── Get Assignment by ID
  async getAssignmentById(
    assignmentId: number,
  ): Promise<EngineerAssignmentEntity> {
    const assignment = await this.assignmentRepository.findOne({
      where: { assignmentId },
      relations: ['engineer', 'complaint', 'photos', 'comments'],
    });
    if (!assignment) {
      throw new HttpException(
        `Assignment with ID ${assignmentId} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    return assignment;
  }

  // ── Upload Repair Photo
  async uploadRepairPhoto(
    assignmentId: number,
    imageUrl: string,
    caption: string | undefined,
    meta: PhotoMeta,
  ): Promise<RepairPhotoEntity> {
    const assignment = await this.assignmentRepository.findOneBy({
      assignmentId,
    });
    if (!assignment) {
      throw new HttpException(
        `Assignment with ID ${assignmentId} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    const complaint = assignment.complaintId
      ? await this.citizenComplaintRepository.findOneBy({
          complaintId: assignment.complaintId,
        })
      : null;

    if (meta.kind === 'after' && meta.hash) {
      // The citizen's own photo of the damage is not proof that it was fixed
      if (
        complaint?.imageHash &&
        hashDistance(complaint.imageHash, meta.hash) <= SAME_PHOTO_MAX_DISTANCE
      ) {
        throw new PhotoRejected(
          "This is the citizen's photo of the problem. Take a new photo of the finished repair.",
        );
      }
      // Nor is a photo that was already used for some other job
      const others = await this.photoRepository
        .createQueryBuilder('p')
        .select(['p.photoId', 'p.assignmentId', 'p.imageHash'])
        .where('p.imageHash IS NOT NULL')
        .andWhere('p.assignmentId != :assignmentId', { assignmentId })
        .getMany();
      const reused = others.find(
        (p) => hashDistance(p.imageHash, meta.hash) <= SAME_PHOTO_MAX_DISTANCE,
      );
      if (reused) {
        throw new PhotoRejected(
          `This photo was already uploaded for job #${reused.assignmentId}. Each repair needs its own photo.`,
        );
      }
    }

    let distanceMeters: number | null = null;
    if (
      meta.location &&
      complaint?.latitude != null &&
      complaint.longitude != null
    ) {
      distanceMeters = Math.round(
        metresBetween(
          meta.location.lat,
          meta.location.lng,
          complaint.latitude,
          complaint.longitude,
        ),
      );
    }

    const photo = this.photoRepository.create({
      assignmentId,
      imageUrl,
      caption,
      kind: meta.kind,
      imageHash: meta.hash,
      latitude: meta.location?.lat ?? null,
      longitude: meta.location?.lng ?? null,
      locationSource: meta.location?.source ?? null,
      distanceMeters,
    });

    const saved = await this.photoRepository.save(photo);
    const label = { before: 'Before', progress: 'Progress', after: 'After' }[
      meta.kind
    ];
    const where =
      distanceMeters != null ? ` (taken ${distanceMeters} m from the pin)` : '';
    await this.activity.log(
      assignment.complaintId,
      'photo',
      `${label} photo added${where}${caption ? `: "${caption}"` : ''}`,
      { role: 'field_engineer', id: assignment.engineerId },
    );
    return saved;
  }

  /**
   * What an engineer must show before a job can be marked Resolved:
   * an "after" photo, taken near the complaint's pin when there is one.
   * Returns how the repair was proved, or throws with what's missing.
   */
  private async requireRepairProof(
    assignmentId: number,
    complaint: CitizenComplaintEntity | null,
  ): Promise<'verified' | 'no_pin'> {
    // After a reopen, only photos taken since then count
    const since = complaint?.reopenedAt ? new Date(complaint.reopenedAt) : null;
    const after = (
      await this.photoRepository.find({
        where: { assignmentId, kind: 'after' },
      })
    ).filter((p) => !since || (p.uploadedAt && p.uploadedAt > since));
    if (!after.length) {
      throw new HttpException(
        since
          ? 'The citizen reopened this job. Add a new "After" photo of the repair before marking it resolved again.'
          : 'Add an "After" photo of the finished repair before marking the job resolved.',
        HttpStatus.BAD_REQUEST,
      );
    }
    const pinned = complaint?.latitude != null && complaint.longitude != null;
    if (!pinned) return 'no_pin';
    if (
      after.some(
        (p) => p.distanceMeters != null && p.distanceMeters <= PROOF_RADIUS_M,
      )
    )
      return 'verified';
    const located = after.filter((p) => p.distanceMeters != null);
    if (!located.length) {
      throw new HttpException(
        'Your "After" photo has no location. Upload it again on site with location turned on, so we can confirm it was taken at the problem\'s spot.',
        HttpStatus.BAD_REQUEST,
      );
    }
    const nearest = Math.min(...located.map((p) => p.distanceMeters));
    throw new HttpException(
      `Your "After" photo was taken ${nearest} m from the reported spot. It must be within ${PROOF_RADIUS_M} m. Take it on site.`,
      HttpStatus.BAD_REQUEST,
    );
  }

  // ── Add Comment
  async addComment(
    assignmentId: number,
    dto: AddCommentDto,
    engineerId: number,
  ): Promise<EngineerCommentEntity> {
    const assignment = await this.assignmentRepository.findOneBy({
      assignmentId,
    });
    if (!assignment) {
      throw new HttpException(
        `Assignment with ID ${assignmentId} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    const comment = this.commentRepository.create({
      assignmentId,
      comment: dto.comment,
      engineerId, // from JWT payload — not from request body
    });

    const saved = await this.commentRepository.save(comment);
    await this.activity.log(assignment.complaintId, 'note', dto.comment, {
      role: 'field_engineer',
      id: engineerId,
    });
    return saved;
  }

  // ── Update Assignment Status (Mark In Progress / Resolved)
  async updateStatus(
    assignmentId: number,
    dto: UpdateAssignmentStatusDto,
  ): Promise<{ message: string }> {
    const assignment = await this.assignmentRepository.findOneBy({
      assignmentId,
    });
    if (!assignment) {
      throw new HttpException(
        `Assignment with ID ${assignmentId} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    const previousJob = assignment.status;
    const linked = assignment.complaintId
      ? await this.citizenComplaintRepository.findOneBy({
          complaintId: assignment.complaintId,
        })
      : null;
    // No "Resolved" without photo proof of the repair
    const proof =
      dto.status === 'Resolved' && previousJob !== 'Resolved'
        ? await this.requireRepairProof(assignmentId, linked)
        : null;
    assignment.status = dto.status;
    await this.assignmentRepository.save(assignment);

    // Keep the citizen's complaint status in step with the repair work
    if (assignment.complaintId) {
      const complaintId = assignment.complaintId;
      const engineer: Actor = {
        role: 'field_engineer',
        id: assignment.engineerId,
      };
      const complaint = await this.citizenComplaintRepository.findOneBy({
        complaintId,
      });
      const complaintStatus =
        dto.status === 'Resolved' ? 'Resolved' : 'In Progress';
      await this.citizenComplaintRepository.update(
        { complaintId },
        {
          status: complaintStatus,
          resolvedAt:
            complaintStatus === 'Resolved'
              ? (complaint?.resolvedAt ?? new Date())
              : null,
          repairProof:
            complaintStatus === 'Resolved'
              ? (proof ?? complaint?.repairProof ?? null)
              : null,
        },
      );
      if (previousJob !== dto.status) {
        await this.activity.log(
          complaintId,
          'status',
          `Engineer marked the job ${dto.status}`,
          engineer,
        );
      }
      if (complaint && complaint.status !== complaintStatus) {
        await this.activity.notify(
          'citizen',
          complaint.citizenId,
          `Report #${complaintId}: ${complaintStatus}`,
          complaintStatus === 'Resolved'
            ? `"${complaint.title}" is fixed. Tell us how the repair went.`
            : `Work has started on "${complaint.title}".`,
          complaintLink.citizen(complaintId),
        );
        if (complaintStatus === 'Resolved') {
          await this.activity.notifyStaff(
            `Complaint #${complaintId} resolved`,
            `${complaint.title} — ${complaint.zone}, ${complaint.ward}`,
            complaintId,
          );
        }
      }
    }
    return {
      message: `Assignment ${assignmentId} status updated to "${dto.status}"`,
    };
  }

  // ── All assignments (officer / admin overview)
  async getAllAssignments(): Promise<EngineerAssignmentEntity[]> {
    return await this.assignmentRepository.find({
      relations: ['engineer'],
      order: { createdAt: 'DESC' },
    });
  }

  // Throws unless the assignment exists and belongs to this engineer
  async assertOwnAssignment(assignmentId: number, engineerId: number) {
    const assignment = await this.assignmentRepository.findOneBy({
      assignmentId,
    });
    if (!assignment) {
      throw new HttpException(
        `Assignment with ID ${assignmentId} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    if (assignment.engineerId !== engineerId) {
      throw new HttpException(
        'This assignment is not yours',
        HttpStatus.FORBIDDEN,
      );
    }
    return assignment;
  }

  // ── Get Photos for an Assignment
  async getPhotosByAssignment(
    assignmentId: number,
  ): Promise<RepairPhotoEntity[]> {
    return await this.photoRepository.find({
      where: { assignmentId },
    });
  }

  // ── Get Comments for an Assignment
  async getCommentsByAssignment(
    assignmentId: number,
  ): Promise<EngineerCommentEntity[]> {
    return await this.commentRepository.find({
      where: { assignmentId },
      order: { createdAt: 'DESC' },
    });
  }
}

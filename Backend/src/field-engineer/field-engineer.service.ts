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
    caption?: string,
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

    const photo = this.photoRepository.create({
      assignmentId,
      imageUrl,
      caption,
    });

    const saved = await this.photoRepository.save(photo);
    await this.activity.log(
      assignment.complaintId,
      'photo',
      caption ? `Repair photo added: "${caption}"` : 'Repair photo added',
      { role: 'field_engineer', id: assignment.engineerId },
    );
    return saved;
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

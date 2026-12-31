import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import {
  CreateZoneOfficerDto,
  UpdateZoneOfficerDto,
  CreateComplaintDto,
  CreateOfficerProfileDto,
  UpdateOfficerProfileDto,
} from './DTO/ZOfficer.dto';
import { ZOfficerEntity } from './Entity/ZOfficer.entity';
import { OfficerProfileEntity } from './Entity/officer-profile.entity';
import { notifyComplaintCreated } from '../pusher/pusher.service';
import { ComplaintEntity } from './Entity/complaint.entity';
import { ActivityService } from '../activity/activity.service';
import type { Actor } from '../activity/any-user.guard';

@Injectable()
export class ZOfficerService {
  constructor(
    @InjectRepository(ZOfficerEntity)
    private readonly zOfficerRepository: Repository<ZOfficerEntity>,
    @InjectRepository(ComplaintEntity)
    private readonly complaintRepository: Repository<ComplaintEntity>,
    @InjectRepository(OfficerProfileEntity)
    private readonly officerProfileRepository: Repository<OfficerProfileEntity>,
    private readonly activity: ActivityService,
  ) {}

  private sanitizeOfficer(officer: ZOfficerEntity): Partial<ZOfficerEntity> {
    const safeOfficer: Partial<ZOfficerEntity> = { ...officer };
    delete safeOfficer.password;
    return safeOfficer;
  }

  /** What other officers may see: no NID number. */
  private colleague(officer: ZOfficerEntity): Partial<ZOfficerEntity> {
    return { id: officer.id, name: officer.name, email: officer.email };
  }

  /** Same, for a record loaded together with its officer. */
  private hideOfficerDetails<T extends { zoneOfficer?: ZOfficerEntity }>(
    record: T,
  ): T {
    return record.zoneOfficer
      ? { ...record, zoneOfficer: this.colleague(record.zoneOfficer) }
      : record;
  }

  async findByEmail(email: string): Promise<ZOfficerEntity | null> {
    const normalized = email.trim().toLowerCase();
    return await this.zOfficerRepository
      .createQueryBuilder('o')
      .addSelect('o.password') // password is select:false — needed for login
      .where('LOWER(TRIM(o.email)) = :email', { email: normalized })
      .getOne();
  }

  async setPasswordHash(userId: number, hashedPassword: string): Promise<void> {
    await this.zOfficerRepository.update(userId, { password: hashedPassword });
  }

  // Create Zone Officer
  async create(
    createZOfficerDto: CreateZoneOfficerDto,
    pendingApproval = false,
  ): Promise<ZOfficerEntity> {
    const hashedPassword = await bcrypt.hash(createZOfficerDto.password, 10);
    const zoneOfficer = this.zOfficerRepository.create({
      name: createZOfficerDto.name,
      email: createZOfficerDto.email.trim().toLowerCase(),
      password: hashedPassword,
      nid: createZOfficerDto.nid,
      pendingApproval,
    });
    return await this.zOfficerRepository.save(zoneOfficer);
  }

  // Public sign-up: the account waits for an admin, and every admin is told
  async signUp(dto: CreateZoneOfficerDto): Promise<ZOfficerEntity> {
    const officer = await this.create(dto, true);
    await this.activity.notifyAdmins(
      'Zone officer waiting for approval',
      `${officer.name} (${officer.email}) signed up as a zone officer. Approve or reject the request.`,
      '/admin/officers',
    );
    return officer;
  }

  // Admin accepts a sign-up: the officer can now sign in
  async approve(id: number): Promise<{ message: string }> {
    const result = await this.zOfficerRepository.update(
      { id, pendingApproval: true },
      { pendingApproval: false },
    );
    if (!result.affected) {
      await this.findOne(id); // 404 when there is no such officer
      return { message: 'This officer is already approved' };
    }
    await this.activity.notify(
      'zone_officer',
      id,
      'Your officer account is approved',
      'An admin approved your account. You can now sign in and review reports.',
      '/ZoneOfficer/Dashboard',
    );
    return { message: 'Officer approved' };
  }

  // Update Zone Officer by ID
  async updateZoneOfficer(
    id: number,
    updateZoneOfficerDto: UpdateZoneOfficerDto,
  ): Promise<{ message: string }> {
    const payload: Partial<ZOfficerEntity> = {};

    if (updateZoneOfficerDto.name !== undefined)
      payload.name = updateZoneOfficerDto.name;
    if (updateZoneOfficerDto.email !== undefined)
      payload.email = updateZoneOfficerDto.email.trim().toLowerCase();
    if (
      updateZoneOfficerDto.password !== undefined &&
      updateZoneOfficerDto.password !== ''
    ) {
      payload.password = await bcrypt.hash(updateZoneOfficerDto.password, 10);
    }
    if (updateZoneOfficerDto.nid !== undefined)
      payload.nid = updateZoneOfficerDto.nid;

    const result = await this.zOfficerRepository.update(id, payload);
    if (result.affected === 0) {
      throw new HttpException(
        `Zone Officer with ID ${id} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    return { message: `Zone Officer with ID ${id} updated successfully` };
  }

  // Delete Zone Officer by ID
  async deleteZoneOfficer(id: number): Promise<{ message: string }> {
    const zoneOfficer = await this.zOfficerRepository.findOneBy({ id });
    if (!zoneOfficer) {
      throw new HttpException(
        `Zone user with ID ${id} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    await this.officerProfileRepository.delete({ zoneOfficerId: id });
    await this.complaintRepository.delete({ zoneOfficerId: id });
    const result = await this.zOfficerRepository.delete(id);
    if (result.affected === 0) {
      throw new HttpException(
        `Zone officer with ID ${id} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    return { message: `Zone officer with ID ${id} deleted successfully` };
  }

  // Get All Zone Officers: everything for admins, approved colleagues for officers
  async findAllFor(viewer: Actor | null): Promise<Partial<ZOfficerEntity>[]> {
    if (viewer?.role === 'admin') {
      const officers = await this.zOfficerRepository.find({
        order: { id: 'ASC' },
      });
      return officers.map((officer) => this.sanitizeOfficer(officer));
    }
    const officers = await this.zOfficerRepository.find({
      where: { pendingApproval: false },
      order: { id: 'ASC' },
    });
    return officers.map((officer) => this.colleague(officer));
  }

  // One officer: full details only for admins and the officer themselves
  async findOneFor(
    id: number,
    viewer: Actor | null,
  ): Promise<Partial<ZOfficerEntity>> {
    const officer = await this.findOne(id);
    const isSelf = viewer?.role === 'zone_officer' && viewer.id === id;
    if (viewer?.role === 'admin' || isSelf) return officer;
    if (officer.pendingApproval) {
      throw new HttpException(
        `Zone Officer with ID ${id} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    return this.colleague(officer);
  }

  // Get Zone Officer by ID
  async findOne(id: number): Promise<Partial<ZOfficerEntity>> {
    const zoneOfficer = await this.zOfficerRepository.findOne({
      where: { id },
    });
    if (!zoneOfficer) {
      throw new HttpException(
        `Zone Officer with ID ${id} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    return this.sanitizeOfficer(zoneOfficer);
  }

  // Create Complaint, filed under the signed-in officer
  async createComplaint(
    dto: CreateComplaintDto,
    officerId: number,
  ): Promise<ComplaintEntity> {
    const zoneOfficer = await this.zOfficerRepository.findOneBy({
      id: officerId,
    });
    if (!zoneOfficer) {
      throw new HttpException(
        `Zone Officer with ID ${officerId} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    // Fields are picked by hand: a complaintId from the client would make
    // save() overwrite that report instead of adding a new one
    const saved = await this.complaintRepository.save(
      this.complaintRepository.create({
        zoneName: dto.zoneName,
        areaName: dto.areaName,
        description: dto.description,
        status: 'Pending',
        zoneOfficerId: officerId,
        zoneOfficer,
      }),
    );

    await notifyComplaintCreated(
      dto.zoneName || 'Unknown Zone',
      dto.areaName || 'Unknown Area',
    );

    return this.hideOfficerDetails(saved);
  }

  /** The report, if this officer filed it. Colleagues may only view it. */
  private async findOwnComplaint(
    id: number,
    officerId: number,
  ): Promise<ComplaintEntity> {
    const complaint = await this.complaintRepository.findOneBy({
      complaintId: id,
    });
    if (!complaint) {
      throw new HttpException(
        `Complaint with ID ${id} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    if (complaint.zoneOfficerId !== officerId) {
      throw new HttpException(
        'You can only change or delete your own field reports',
        HttpStatus.FORBIDDEN,
      );
    }
    return complaint;
  }

  // Update Complaint Status
  async updateComplaintStatus(
    id: number,
    status: string,
    officerId: number,
  ): Promise<object> {
    const complaint = await this.findOwnComplaint(id, officerId);
    complaint.status = status;
    await this.complaintRepository.save(complaint);
    return {
      message: `Complaint with ID ${id} updated to status ${status} successfully`,
    };
  }

  // Delete Complaint
  async deleteComplaint(
    id: number,
    officerId: number,
  ): Promise<{ message: string }> {
    await this.findOwnComplaint(id, officerId);
    await this.complaintRepository.delete(id);
    return { message: `Complaint with ID ${id} deleted successfully` };
  }

  // Get Complaint by ID
  async getComplaintById(id: number): Promise<ComplaintEntity> {
    const complaint = await this.complaintRepository.findOne({
      where: { complaintId: id },
      relations: ['zoneOfficer'],
    });
    if (!complaint) {
      throw new HttpException(
        `Complaint with ID ${id} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    return this.hideOfficerDetails(complaint);
  }

  // Get All Complaints by Zone Officer
  async getComplaintsByOfficer(
    zoneOfficerId: number,
  ): Promise<ComplaintEntity[]> {
    const complaints = await this.complaintRepository.find({
      where: { zoneOfficerId },
      relations: ['zoneOfficer'],
    });
    return complaints.map((c) => this.hideOfficerDetails(c));
  }

  // Create Officer Profile (One-to-One)
  async createOfficerProfile(
    createOfficerProfileDto: CreateOfficerProfileDto,
  ): Promise<OfficerProfileEntity> {
    const zoneOfficer = await this.zOfficerRepository.findOneBy({
      id: createOfficerProfileDto.zoneOfficerId,
    });
    if (!zoneOfficer) {
      throw new HttpException(
        `Zone Officer with ID ${createOfficerProfileDto.zoneOfficerId} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    const existingProfile = await this.officerProfileRepository.findOne({
      where: { zoneOfficerId: createOfficerProfileDto.zoneOfficerId },
    });
    if (existingProfile) {
      throw new HttpException(
        `Profile already exists for Officer with ID ${createOfficerProfileDto.zoneOfficerId}`,
        HttpStatus.BAD_REQUEST,
      );
    }
    const profile = this.officerProfileRepository.create(
      createOfficerProfileDto,
    );
    return await this.officerProfileRepository.save(profile);
  }

  // Update the signed-in officer's own profile
  async updateOfficerProfile(
    zoneOfficerId: number,
    dto: UpdateOfficerProfileDto,
  ): Promise<OfficerProfileEntity> {
    const profile = await this.officerProfileRepository.findOne({
      where: { zoneOfficerId },
    });
    if (!profile) {
      throw new HttpException(
        'Create your profile first',
        HttpStatus.NOT_FOUND,
      );
    }
    Object.assign(profile, dto);
    return await this.officerProfileRepository.save(profile);
  }

  // Remember the NID scan's file name; returns the previous one so it can be removed
  async setNidImage(id: number, fileName: string): Promise<string | null> {
    const previous = await this.getNidImage(id);
    const result = await this.zOfficerRepository.update(id, {
      nidImage: fileName,
    });
    if (!result.affected) {
      throw new HttpException('Zone officer not found', HttpStatus.NOT_FOUND);
    }
    return previous;
  }

  async getNidImage(id: number): Promise<string | null> {
    const officer = await this.zOfficerRepository
      .createQueryBuilder('o')
      .addSelect('o.nidImage')
      .where('o.id = :id', { id })
      .getOne();
    return officer?.nidImage ?? null;
  }

  // Get Officer Profile (One-to-One)
  async getOfficerProfile(
    zoneOfficerId: number,
  ): Promise<OfficerProfileEntity> {
    const profile = await this.officerProfileRepository.findOne({
      where: { zoneOfficerId },
      relations: ['zoneOfficer'],
    });
    if (!profile) {
      throw new HttpException(
        `Profile not found for Officer with ID ${zoneOfficerId}`,
        HttpStatus.NOT_FOUND,
      );
    }
    return this.hideOfficerDetails(profile);
  }
}

import {
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { JwtService } from '@nestjs/jwt';
import { MailerService } from '@nestjs-modules/mailer';
import { AdminEntity } from './Entity/admin.entity';
import { SecurityService } from '../account/security.service';
import { MailService } from '../account/mail.service';
import { ProfileEntity } from './Entity/profile.entity';
import { ZoneOfficerEntity } from './Entity/zoneOfficer.entity';
import { FieldEngineerEntity } from '../field-engineer/Entity/field-engineer.entity';
import { AdminDTO } from './DTO/AdminDTO';
import { UpdatePhoneDTO } from './DTO/UpdatePhoneDTO';
import { AdminLoginDTO } from './DTO/AdminLoginDTO';
import {
  CreateManagedOfficerDTO,
  CreateProfileDTO,
  SendMailDTO,
  UpdateAdminDTO,
  UpdateManagedOfficerDTO,
  UpdateProfileDTO,
} from './DTO/AdminOperationsDTO';

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(AdminEntity)
    private adminRepository: Repository<AdminEntity>,
    @InjectRepository(ProfileEntity)
    private profileRepository: Repository<ProfileEntity>,
    @InjectRepository(ZoneOfficerEntity)
    private zoneOfficerRepository: Repository<ZoneOfficerEntity>,
    @InjectRepository(FieldEngineerEntity)
    private engineerRepository: Repository<FieldEngineerEntity>,
    private mailService: MailerService,
    private jwtService: JwtService,
    private readonly security: SecurityService,
    private readonly mail: MailService,
  ) {}

  private sanitizeAdmin(
    admin: AdminEntity | null,
  ): Partial<AdminEntity> | null {
    if (!admin) return null;
    const safeAdmin: Partial<AdminEntity> = { ...admin };
    delete safeAdmin.password;
    return safeAdmin;
  }

  private sanitizeAdmins(admins: AdminEntity[]): Partial<AdminEntity>[] {
    return admins
      .map((admin) => this.sanitizeAdmin(admin))
      .filter((a): a is Partial<AdminEntity> => a !== null);
  }

  async getAllAdmins() {
    const admins = await this.adminRepository.find();
    return this.sanitizeAdmins(admins);
  }

  async getAdminById(id: number) {
    const admin = await this.adminRepository.findOne({
      where: { id },
      relations: ['profile'],
    });
    return this.sanitizeAdmin(admin);
  }

  getZoneOfficer(id: number) {
    return this.zoneOfficerRepository.findOne({
      where: { id },
      relations: ['admin'],
    });
  }

  async getEngineer(id: number) {
    const engineer = await this.engineerRepository.findOneBy({ id });
    if (!engineer) return null;
    const safeEngineer: Partial<FieldEngineerEntity> = { ...engineer };
    delete safeEngineer.password;
    return safeEngineer;
  }

  async createAdmin(dto: AdminDTO) {
    const existing = await this.adminRepository.findOneBy({ email: dto.email });
    if (existing) {
      throw new HttpException(
        'An admin with this email already exists.',
        HttpStatus.CONFLICT,
      );
    }
    const salt = await bcrypt.genSalt();
    dto.password = await bcrypt.hash(dto.password, salt);
    const saved = await this.adminRepository.save(dto);
    // Never send the password hash back
    return this.sanitizeAdmin(saved as AdminEntity);
  }

  countAdmins() {
    return this.adminRepository.count();
  }

  deleteAdmin(id: number) {
    return this.adminRepository.delete(id);
  }

  async updateAdmin(id: number, mydata: UpdateAdminDTO) {
    if (mydata.password) {
      const salt = await bcrypt.genSalt();
      mydata.password = await bcrypt.hash(mydata.password, salt);
    }
    await this.adminRepository.update(id, mydata);
    return this.getAdminById(id);
  }

  async setPhoto(id: number, filename: string) {
    const admin = await this.adminRepository.findOneBy({ id });
    if (!admin) throw new NotFoundException('Admin not found');
    const previous = admin.filename || null;
    await this.adminRepository.update(id, { filename });
    return previous;
  }

  async updateProfile(adminId: number, data: UpdateProfileDTO) {
    const profile = await this.profileRepository.findOne({
      where: { admin: { id: adminId } },
    });
    if (!profile) {
      throw new NotFoundException('Create your profile first');
    }
    Object.assign(profile, data);
    return this.profileRepository.save(profile);
  }

  updateAdminPartial(id: number, mydata: UpdatePhoneDTO) {
    return this.adminRepository.update(id, mydata);
  }

  async searchAdmin(name: string) {
    const admins = await this.adminRepository.find({
      where: { name: ILike(`%${name ?? ''}%`) },
      order: { name: 'ASC' },
    });
    return this.sanitizeAdmins(admins);
  }

  async createOfficer(data: CreateManagedOfficerDTO) {
    const admin = await this.adminRepository.findOneBy({ id: data.adminId });
    if (!admin) {
      throw new NotFoundException(`Admin with ID ${data.adminId} not found`);
    }
    const officer = this.zoneOfficerRepository.create({
      name: data.name,
      zone: data.zone,
      admin: admin,
    });
    return this.zoneOfficerRepository.save(officer);
  }

  getOfficers() {
    return this.zoneOfficerRepository.find({
      relations: ['admin'],
      order: { zone: 'ASC' },
    });
  }

  async deleteOfficer(id: number) {
    const officer = await this.zoneOfficerRepository.delete(id);
    // await pusher.trigger('admin-channel', 'officer-delete', {
    //   message: 'Officer Deleted Successfully.',
    // });
    return officer;
  }

  async updateOfficer(id: number, data: UpdateManagedOfficerDTO) {
    const officer = await this.zoneOfficerRepository.update(id, data);
    // await pusher.trigger('admin-channel', 'officer-update', {
    //   message: 'You successfully updated officer account',
    // });
    return officer;
  }

  searchOfficer(name: string) {
    return this.zoneOfficerRepository.find({
      where: [
        { name: ILike(`%${name ?? ''}%`) },
        { zone: ILike(`%${name ?? ''}%`) },
      ],
      relations: ['admin'],
      order: { name: 'ASC' },
    });
  }

  async signin(mydata: AdminLoginDTO) {
    const admin = await this.adminRepository
      .createQueryBuilder('admin')
      .addSelect('admin.password')
      .where('admin.email = :email', { email: mydata.email })
      .getOne();
    if (!admin || !mydata.password) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const record = {
      role: 'admin' as const,
      id: admin.id,
      name: admin.name,
      email: admin.email,
    };
    await this.security.assertNotLocked('admin', record.id);
    const match = await bcrypt.compare(mydata.password, admin.password);
    if (!match) {
      await this.security.loginFailed(record);
      throw new UnauthorizedException('Invalid email or password');
    }
    await this.security.loginSucceeded(record);
    const payload = { sub: admin.id, email: admin.email };
    const token = this.jwtService.sign(payload);
    return {
      message: 'Login Successful',
      access_token: token,
      id: admin.id,
      name: admin.name,
    };
  }

  async createProfile(mydata: CreateProfileDTO) {
    const admin = await this.adminRepository.findOneBy({ id: mydata.adminId });
    if (!admin) {
      throw new HttpException('Admin not found', HttpStatus.NOT_FOUND);
    }
    const existingProfile = await this.profileRepository.findOne({
      where: { admin: { id: mydata.adminId } },
    });
    if (existingProfile) {
      throw new HttpException(
        'This admin already has a profile.',
        HttpStatus.BAD_REQUEST,
      );
    }
    const profile = this.profileRepository.create({
      address: mydata.address,
      department: mydata.department,
      admin: admin,
    });
    return this.profileRepository.save(profile);
  }

  async sendmail(data: SendMailDTO) {
    if (!this.mail.enabled)
      throw new ServiceUnavailableException(
        "Email isn't set up on this server, so nothing was sent.",
      );
    await this.mailService.sendMail({
      to: data.email,
      subject: data.subject,
      text: data.text,
    });
    return { message: 'Mail sent successfully' };
  }
}

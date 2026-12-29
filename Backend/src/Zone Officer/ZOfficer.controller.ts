import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
  UseInterceptors,
  UsePipes,
  ValidationPipe,
  UploadedFile,
  HttpException,
  HttpStatus,
  ParseIntPipe,
  Req,
  Res,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import type { Request, Response } from 'express';
import { ZOfficerService } from './ZOfficer.service';
import {
  CreateZoneOfficerDto,
  UpdateZoneOfficerDto,
  CreateComplaintDto,
  UpdateComplainDto,
  CreateOfficerProfileDto,
  UpdateOfficerProfileDto,
} from './DTO/ZOfficer.dto';
import { diskStorage, MulterError } from 'multer';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import { OtpService } from '../otp.service';
import { Audited, bodyField, param } from '../account/audited';
import { AuthThrottle, MailThrottle } from '../common/throttle';
import { cleanUploadedImage } from '../common/image';
import { saveTo, storagePath } from '../common/storage';
import { actorFromPassport } from '../activity/any-user.guard';

type OfficerRequest = Request & { user: { userId: number; email: string } };

/** Routes open to officers and admins: req.user has userId (officer) or id (admin) */
type StaffRequest = Request & {
  user: { userId?: number; id?: number; email?: string };
};

/** Officers may only touch their own account; admins may touch any. */
function assertOwnAccountOrAdmin(req: StaffRequest, officerId: number) {
  const actor = actorFromPassport(req.user);
  if (actor?.role === 'admin') return;
  if (actor?.role === 'zone_officer' && actor.id === officerId) return;
  throw new ForbiddenException('You can only change your own account');
}

@Controller('zone-officer')
export class ZOfficerController {
  constructor(
    private readonly ZOfficerService: ZOfficerService,
    private readonly otpService: OtpService,
  ) {}

  // Send OTP — used by sign-up and by "change email", so the address
  // usually does not belong to an existing officer yet.
  @Post('send-otp')
  @MailThrottle()
  async sendOtp(@Body('email') email: string) {
    const normalized =
      typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!/^[a-z0-9._+-]+@gmail\.com$/.test(normalized)) {
      throw new HttpException(
        'A valid Gmail address is required',
        HttpStatus.BAD_REQUEST,
      );
    }
    await this.otpService.sendOtp(normalized);
    return { message: `An OTP has been sent to ${normalized}` };
  }

  // Verify OTP
  @Post('verify-otp')
  @AuthThrottle()
  verifyOtp(@Body() body: { email: string; otp: string }) {
    const email = (body?.email ?? '').trim().toLowerCase();
    const isValid = this.otpService.verifyOtp(email, String(body?.otp ?? ''));
    if (isValid) {
      return { message: 'OTP verified successfully' };
    } else {
      throw new HttpException('Invalid or expired OTP', HttpStatus.BAD_REQUEST);
    }
  }

  // Create Zone Officer (public sign-up) — the email must have passed
  // OTP verification within the last 15 minutes. The account can't sign in until
  // an admin approves it.
  @Post('create-ZoneOfficer')
  @AuthThrottle()
  @Audited('officer_signed_up', bodyField('email'))
  @UsePipes(new ValidationPipe())
  async CreateZoneOfficer(
    @Body() CreateZoneOfficerDto: CreateZoneOfficerDto,
  ): Promise<object> {
    const email = (CreateZoneOfficerDto.email ?? '').trim().toLowerCase();
    if (await this.ZOfficerService.findByEmail(email)) {
      throw new HttpException(
        'An officer with this email already exists',
        HttpStatus.CONFLICT,
      );
    }
    if (!this.otpService.consumeVerifiedEmail(email)) {
      throw new HttpException(
        'Please verify your email with OTP first',
        HttpStatus.BAD_REQUEST,
      );
    }
    const created = await this.ZOfficerService.signUp(CreateZoneOfficerDto);
    const safe: Partial<typeof created> = { ...created };
    delete safe.password;
    return safe;
  }

  // Create Zone Officer as an admin — no OTP needed
  @UseGuards(AuthGuard('admin-jwt'))
  @Post('admin-create')
  @Audited('officer_created', bodyField('email'))
  @UsePipes(new ValidationPipe())
  async adminCreateZoneOfficer(
    @Body() dto: CreateZoneOfficerDto,
  ): Promise<object> {
    if (await this.ZOfficerService.findByEmail(dto.email ?? '')) {
      throw new HttpException(
        'An officer with this email already exists',
        HttpStatus.CONFLICT,
      );
    }
    const created = await this.ZOfficerService.create(dto);
    const safe: Partial<typeof created> = { ...created };
    delete safe.password;
    return safe;
  }

  // Approve an officer who signed up (admins only). To turn a request down, delete it.
  @UseGuards(AuthGuard('admin-jwt'))
  @Patch('approve/:id')
  @Audited('officer_approved', param('officer'))
  async approveZoneOfficer(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ message: string }> {
    return await this.ZOfficerService.approve(id);
  }

  // Update Zone Officer by ID (the officer themselves, or an admin)
  @UseGuards(AuthGuard(['jwt', 'admin-jwt']))
  @Put('update/:id')
  @Audited('officer_updated', param('officer'))
  async updateZoneOfficer(
    @Param('id', ParseIntPipe) id: number,
    @Body() UpdateZoneOfficerDto: UpdateZoneOfficerDto,
    @Req() req: StaffRequest,
  ): Promise<{ message: string }> {
    assertOwnAccountOrAdmin(req, id);
    return await this.ZOfficerService.updateZoneOfficer(
      id,
      UpdateZoneOfficerDto,
    );
  }

  // Delete Zone Officer by ID (the officer themselves, or an admin)
  @UseGuards(AuthGuard(['jwt', 'admin-jwt']))
  @Delete('delete-zone-officer/:id')
  @Audited('officer_deleted', param('officer'))
  async deleteZoneOfficer(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: StaffRequest,
  ): Promise<{ message: string }> {
    assertOwnAccountOrAdmin(req, id);
    return this.ZOfficerService.deleteZoneOfficer(id);
  }

  // Get All Zone Officers. Officers see approved colleagues without their NID numbers.
  @UseGuards(AuthGuard(['jwt', 'admin-jwt']))
  @Get('all')
  async getAllZoneOfficers(@Req() req: StaffRequest) {
    return await this.ZOfficerService.findAllFor(actorFromPassport(req.user));
  }

  // Create Complaint — always filed under the signed-in officer
  @UseGuards(AuthGuard('jwt'))
  @Post('create-complaint')
  @Audited('field_report_created', bodyField('title'))
  @UsePipes(new ValidationPipe())
  async createComplaint(
    @Body() dto: CreateComplaintDto,
    @Req() req: OfficerRequest,
  ): Promise<object> {
    return await this.ZOfficerService.createComplaint(
      dto,
      Number(req.user.userId),
    );
  }

  // Update Complaint Status — only the officer who filed it
  @UseGuards(AuthGuard('jwt'))
  @Patch('update-complaint/:id')
  @Audited('field_report_updated', param('field report'))
  @UsePipes(new ValidationPipe())
  async updateComplaintStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() UpdateComplaintDto: UpdateComplainDto,
    @Req() req: OfficerRequest,
  ): Promise<object> {
    return this.ZOfficerService.updateComplaintStatus(
      id,
      UpdateComplaintDto.status,
      Number(req.user.userId),
    );
  }

  // Delete Complaint — only the officer who filed it
  @UseGuards(AuthGuard('jwt'))
  @Delete('delete-complaint/:id')
  @Audited('field_report_deleted', param('field report'))
  @UsePipes(new ValidationPipe())
  async deleteComplaint(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: OfficerRequest,
  ): Promise<{ message: string }> {
    return this.ZOfficerService.deleteComplaint(id, Number(req.user.userId));
  }

  // Get Complaint by ID (any officer may view)
  @UseGuards(AuthGuard('jwt'))
  @Get('complaint/:id')
  async getComplaintById(@Param('id', ParseIntPipe) id: number) {
    return await this.ZOfficerService.getComplaintById(id);
  }

  // Get Complaints by Zone Officer (any officer may view)
  @UseGuards(AuthGuard('jwt'))
  @Get('officer/:officerId/complaints')
  async getComplaintsByOfficer(
    @Param('officerId', ParseIntPipe) officerId: number,
  ) {
    return await this.ZOfficerService.getComplaintsByOfficer(officerId);
  }

  // Create Officer Profile (One-to-One)
  @UseGuards(AuthGuard('jwt'))
  // Creates the signed-in officer's own profile
  @UseGuards(AuthGuard('jwt'))
  @Post('officer-profile/create')
  @UsePipes(new ValidationPipe())
  async createOfficerProfile(
    @Body() createOfficerProfileDto: CreateOfficerProfileDto,
    @Req() req: OfficerRequest,
  ) {
    createOfficerProfileDto.zoneOfficerId = Number(req.user.userId);
    return await this.ZOfficerService.createOfficerProfile(
      createOfficerProfileDto,
    );
  }

  // Updates the signed-in officer's own profile
  @UseGuards(AuthGuard('jwt'))
  @Put('officer-profile')
  @UsePipes(new ValidationPipe())
  async updateOfficerProfile(
    @Body() dto: UpdateOfficerProfileDto,
    @Req() req: OfficerRequest,
  ) {
    return await this.ZOfficerService.updateOfficerProfile(
      Number(req.user.userId),
      dto,
    );
  }

  // Get Officer Profile (One-to-One)
  @UseGuards(AuthGuard('jwt'))
  @Get('officer/:officerId/profile')
  async getOfficerProfile(@Param('officerId', ParseIntPipe) officerId: number) {
    return await this.ZOfficerService.getOfficerProfile(officerId);
  }

  // Upload the signed-in officer's NID scan (replaces any earlier one)
  @UseGuards(AuthGuard('jwt'))
  @Post('upload-nid')
  @Audited('officer_nid_uploaded')
  @UseInterceptors(
    FileInterceptor('image', {
      fileFilter: (req, file, cb) => {
        if (/\.(jpg|jpeg|png|webp)$/i.test(file.originalname)) {
          cb(null, true);
        } else {
          cb(new MulterError('LIMIT_UNEXPECTED_FILE', 'image'), false);
        }
      },
      limits: { fileSize: 2 * 1024 * 1024 },
      storage: diskStorage({
        // Private: kept outside the uploads folder, which is served publicly
        destination: saveTo('private/nid'),
        filename: (req, file, callback) => {
          const officerId = (req as unknown as OfficerRequest).user?.userId;
          callback(
            null,
            `${officerId}-${Date.now()}${path.extname(file.originalname).toLowerCase()}`,
          );
        },
      }),
    }),
  )
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: OfficerRequest,
  ) {
    if (!file) {
      throw new HttpException('No file uploaded', HttpStatus.BAD_REQUEST);
    }
    await cleanUploadedImage(file);
    const previous = await this.ZOfficerService.setNidImage(
      Number(req.user.userId),
      file.filename,
    );
    if (previous) {
      fs.rm(
        storagePath('private/nid', previous),
        { force: true },
        () => undefined,
      );
    }
    return { message: 'NID uploaded successfully' };
  }

  // The signed-in officer's own NID scan
  @UseGuards(AuthGuard('jwt'))
  @Get('nid-image')
  async getNidImage(@Req() req: OfficerRequest, @Res() res: Response) {
    const fileName = await this.ZOfficerService.getNidImage(
      Number(req.user.userId),
    );
    if (!fileName || !fs.existsSync(storagePath('private/nid', fileName))) {
      throw new NotFoundException('No NID uploaded yet');
    }
    res.setHeader('Cache-Control', 'private, no-store');
    return res.sendFile(path.basename(fileName), {
      root: storagePath('private/nid'),
    });
  }

  // NOTE: @Get(':id') must always be last — otherwise it intercepts named routes above
  @UseGuards(AuthGuard(['jwt', 'admin-jwt']))
  @Get(':id')
  async getZoneOfficerById(@Param('id') id: string, @Req() req: StaffRequest) {
    const parsedId = parseInt(id, 10);
    if (isNaN(parsedId)) {
      throw new HttpException('Invalid ID format', HttpStatus.BAD_REQUEST);
    }
    return await this.ZOfficerService.findOneFor(
      parsedId,
      actorFromPassport(req.user),
    );
  }
}

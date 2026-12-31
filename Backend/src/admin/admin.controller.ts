import {
  Controller,
  Get,
  Post,
  Body,
  Delete,
  Param,
  Put,
  Patch,
  Query,
  UsePipes,
  ValidationPipe,
  UseInterceptors,
  UploadedFile,
  Res,
  HttpException,
  HttpStatus,
  UnauthorizedException,
  UseGuards,
  ParseIntPipe,
  Req,
  ForbiddenException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import type { Request, Response } from 'express';
import { diskStorage, MulterError } from 'multer';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import { AdminService } from './admin.service';
import { AdminDTO } from './DTO/AdminDTO';
import { UpdatePhoneDTO } from './DTO/UpdatePhoneDTO';
import {
  CreateManagedOfficerDTO,
  CreateProfileDTO,
  SendMailDTO,
  UpdateAdminDTO,
  UpdateManagedOfficerDTO,
  UpdateProfileDTO,
} from './DTO/AdminOperationsDTO';
import { AdminLoginDTO } from './DTO/AdminLoginDTO';
import { Audited, bodyField, param } from '../account/audited';
import { AuthThrottle, MailThrottle } from '../common/throttle';
import { cleanUploadedImage } from '../common/image';
import { saveTo, storagePath } from '../common/storage';
type AdminRequest = Request & { user: { id: number; email: string } };

// Admins may change only their own account and profile
function assertSelf(req: AdminRequest, id: number) {
  if (Number(req.user?.id) !== id) {
    throw new ForbiddenException('You can only change your own account');
  }
}

const photoUpload = FileInterceptor('file', {
  storage: diskStorage({
    destination: saveTo('uploads'),
    filename: (req, file, cb) => {
      cb(
        null,
        Date.now() + '-' + file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_'),
      );
    },
  }),
  fileFilter: (req, file, cb) => {
    if (/\.(jpg|jpeg|png|webp)$/i.test(file.originalname)) {
      cb(null, true);
    } else {
      cb(new MulterError('LIMIT_UNEXPECTED_FILE', 'image'), false);
    }
  },
  limits: { fileSize: 300000 },
});

@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  // Auth
  @Post('signin')
  @AuthThrottle()
  async signin(@Body() mydto: AdminLoginDTO) {
    const result = await this.adminService.signin(mydto);
    if (!result) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return result;
  }

  // First-run setup: tells the frontend whether any admin exists yet
  @Get('setup-status')
  async setupStatus() {
    return { needsSetup: (await this.adminService.countAdmins()) === 0 };
  }

  // First-run setup: creates the very first admin. Refused once any admin exists.
  @Post('setup')
  @AuthThrottle()
  @Audited('admin_setup', bodyField('email'))
  @UsePipes(new ValidationPipe())
  async setup(@Body() dto: AdminDTO) {
    if ((await this.adminService.countAdmins()) > 0) {
      throw new HttpException(
        'Setup already completed — sign in as an existing admin to add more admins.',
        HttpStatus.FORBIDDEN,
      );
    }
    dto.filename = '';
    return this.adminService.createAdmin(dto);
  }

  // Admin CRUD
  @UseGuards(AuthGuard('admin-jwt'))
  @Post('createAdmin')
  @Audited('admin_created', bodyField('email'))
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: saveTo('uploads'),
        filename: (req, file, cb) => {
          cb(null, Date.now() + '-' + file.originalname);
        },
      }),
      fileFilter: (req, file, cb) => {
        if (file.originalname.match(/\.(jpg|jpeg|png|webp)$/)) {
          cb(null, true);
        } else {
          cb(new MulterError('LIMIT_UNEXPECTED_FILE', 'image'), false);
        }
      },
      limits: { fileSize: 300000 },
    }),
  )
  @UsePipes(new ValidationPipe())
  async createAdmin(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: AdminDTO,
  ): Promise<object> {
    await cleanUploadedImage(file);
    dto.filename = file ? file.filename : '';
    return this.adminService.createAdmin(dto);
  }

  @UseGuards(AuthGuard('admin-jwt'))
  @Get('getAllAdmin')
  async getAllAdmins() {
    try {
      return await this.adminService.getAllAdmins();
    } catch {
      throw new HttpException(
        {
          status: HttpStatus.INTERNAL_SERVER_ERROR,
          error: 'Failed to fetch admins',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @UseGuards(AuthGuard('admin-jwt'))
  @Get('getAdminby/:id')
  getAdminById(@Param('id', ParseIntPipe) id: number): object {
    return this.adminService.getAdminById(id);
  }

  @UseGuards(AuthGuard('admin-jwt'))
  @Delete('delete/:id')
  @Audited('admin_deleted', param('admin'))
  deleteAdmin(@Param('id', ParseIntPipe) id: number): object {
    return this.adminService.deleteAdmin(id);
  }

  @UseGuards(AuthGuard('admin-jwt'))
  @Put('update/:id')
  @Audited('admin_updated', param('admin'))
  updateAdmin(
    @Param('id', ParseIntPipe) id: number,
    @Body() mydata: UpdateAdminDTO,
    @Req() req: AdminRequest,
  ): object {
    assertSelf(req, id);
    return this.adminService.updateAdmin(id, mydata);
  }

  // Replace the signed-in admin's photo
  @UseGuards(AuthGuard('admin-jwt'))
  @Post('photo')
  @Audited('admin_photo_changed')
  @UseInterceptors(photoUpload)
  async uploadPhoto(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: AdminRequest,
  ) {
    if (!file)
      throw new HttpException('No file uploaded', HttpStatus.BAD_REQUEST);
    await cleanUploadedImage(file);
    const previous = await this.adminService.setPhoto(
      Number(req.user.id),
      file.filename,
    );
    if (previous) {
      fs.rm(storagePath('uploads', previous), { force: true }, () => undefined);
    }
    return { message: 'Photo updated', filename: file.filename };
  }

  @UseGuards(AuthGuard('admin-jwt'))
  @Patch('partialupdate/:id')
  updateAdminPartial(
    @Param('id', ParseIntPipe) id: number,
    @Body() mydata: UpdatePhoneDTO,
    @Req() req: AdminRequest,
  ): object {
    assertSelf(req, id);
    return this.adminService.updateAdminPartial(id, mydata);
  }

  @UseGuards(AuthGuard('admin-jwt'))
  @Get('search')
  SearchAdmin(@Query('name') name: string): object {
    return this.adminService.searchAdmin(name);
  }

  // Profile
  @UseGuards(AuthGuard('admin-jwt'))
  @Post('createProfile')
  createProfile(@Body() data: CreateProfileDTO, @Req() req: AdminRequest) {
    assertSelf(req, data.adminId);
    return this.adminService.createProfile(data);
  }

  @UseGuards(AuthGuard('admin-jwt'))
  @Put('profile')
  updateProfile(@Body() data: UpdateProfileDTO, @Req() req: AdminRequest) {
    return this.adminService.updateProfile(Number(req.user.id), data);
  }

  // Zone Officer (admin-managed)
  @UseGuards(AuthGuard('admin-jwt'))
  @Get('getZoneOfficerby/:id')
  getZoneOfficer(@Param('id', ParseIntPipe) id: number): object {
    return this.adminService.getZoneOfficer(id);
  }

  @UseGuards(AuthGuard('admin-jwt'))
  @Get('getEngineerby/:id')
  getEngineer(@Param('id', ParseIntPipe) id: number): object {
    return this.adminService.getEngineer(id);
  }

  @UseGuards(AuthGuard('admin-jwt'))
  @Post('createOfficer')
  @Audited('roster_officer_created', bodyField('email'))
  createOfficer(@Body() data: CreateManagedOfficerDTO) {
    return this.adminService.createOfficer(data);
  }

  @UseGuards(AuthGuard('admin-jwt'))
  @Get('officers')
  getOfficers() {
    return this.adminService.getOfficers();
  }

  @UseGuards(AuthGuard('admin-jwt'))
  @Delete('officer/:id')
  @Audited('roster_officer_deleted', param('roster officer'))
  deleteOfficer(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.deleteOfficer(id);
  }

  @UseGuards(AuthGuard('admin-jwt'))
  @Get('searchOfficer')
  searchOfficer(@Query('name') name: string) {
    return this.adminService.searchOfficer(name);
  }

  @UseGuards(AuthGuard('admin-jwt'))
  @Put('officer/:id')
  @Audited('roster_officer_updated', param('roster officer'))
  updateOfficer(
    @Param('id', ParseIntPipe) id: number,
    @Body() data: UpdateManagedOfficerDTO,
  ) {
    return this.adminService.updateOfficer(id, data);
  }

  // Image
  @UseGuards(AuthGuard('admin-jwt'))
  @Get('getimage/:name')
  getImage(@Param('name') name: string, @Res() res: Response) {
    // Sanitize filename to prevent path traversal (e.g. ../../.env)
    const safeFilename = path.basename(name);
    return res.sendFile(safeFilename, { root: storagePath('uploads') });
  }

  // Mail
  @UseGuards(AuthGuard('admin-jwt'))
  @Post('sendmail')
  @MailThrottle()
  @Audited('email_sent', bodyField('email'), bodyField('subject'))
  sendMail(@Body() data: SendMailDTO) {
    return this.adminService.sendmail(data);
  }
}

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
} from '@nestjs/common';
import * as path from 'path';
import type { Response } from 'express';
import { diskStorage, MulterError } from 'multer';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import { AdminService } from './admin.service';
import { AdminDTO } from './DTO/AdminDTO';
import { UpdatePhoneDTO } from './DTO/UpdatePhoneDTO';
import { CreateManagedOfficerDTO, CreateProfileDTO, SendMailDTO } from './DTO/AdminOperationsDTO';
import { AdminLoginDTO } from './DTO/AdminLoginDTO';
import { ZoneOfficerEntity } from './Entity/zoneOfficer.entity';

@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  // Auth
  @Post('signin')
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
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads',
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
  createAdmin(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: AdminDTO,
  ): object {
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
  deleteAdmin(@Param('id', ParseIntPipe) id: number): object {
    return this.adminService.deleteAdmin(id);
  }

  @UseGuards(AuthGuard('admin-jwt'))
  @Put('update/:id')
  updateAdmin(@Param('id', ParseIntPipe) id: number, @Body() mydata: AdminDTO): object {
    return this.adminService.updateAdmin(id, mydata);
  }

  @UseGuards(AuthGuard('admin-jwt'))
  @Patch('partialupdate/:id')
  updateAdminPartial(
    @Param('id', ParseIntPipe) id: number,
    @Body() mydata: UpdatePhoneDTO,
  ): object {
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
  createProfile(@Body() data: CreateProfileDTO) {
    return this.adminService.createProfile(data);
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
  updateOfficer(
    @Param('id', ParseIntPipe) id: number,
    @Body() data: Partial<ZoneOfficerEntity>,
  ) {
    return this.adminService.updateOfficer(id, data);
  }

  // Image
  @UseGuards(AuthGuard('admin-jwt'))
  @Get('getimage/:name')
  getImage(@Param('name') name: string, @Res() res: Response) {
    // Sanitize filename to prevent path traversal (e.g. ../../.env)
    const safeFilename = path.basename(name);
    return res.sendFile(safeFilename, { root: './uploads' });
  }

  // Mail
  @UseGuards(AuthGuard('admin-jwt'))
  @Post('sendmail')
  sendMail(@Body() data: SendMailDTO) {
    return this.adminService.sendmail(data);
  }
}

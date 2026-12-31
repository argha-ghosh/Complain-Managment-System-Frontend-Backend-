import {
  Body,
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { Request } from 'express';
import { actorFromPassport } from '../activity/any-user.guard';
import { FileInterceptor } from '@nestjs/platform-express';
import { promises as fs } from 'fs';
import { photoHash } from '../common/photo-hash';
import { validPoint } from '../common/geo';
import type { PhotoMeta } from './field-engineer.service';
import { AuthGuard } from '@nestjs/passport';
import { diskStorage, MulterError } from 'multer';
import { FieldEngineerService } from './field-engineer.service';
import { FieldEngineerAuthGuard } from './field-engineer-auth.guard';
import {
  AddCommentDto,
  AssignComplaintDto,
  LoginEngineerDto,
  RegisterEngineerDto,
  UpdateAssignmentStatusDto,
} from './DTO/field-engineer.dto';
import { Audited, bodyField, param } from '../account/audited';
import { AuthThrottle } from '../common/throttle';
import { cleanUploadedImage } from '../common/image';
import { saveTo } from '../common/storage';

type EngineerRequest = Request & { user: { id: number } };

/** Engineers may only touch their own data. */
function assertSelf(req: EngineerRequest, id: number) {
  if (Number(req.user?.id) !== id) {
    throw new HttpException(
      'You can only access your own data',
      HttpStatus.FORBIDDEN,
    );
  }
}

@Controller('field-engineer')
export class FieldEngineerController {
  constructor(private readonly fieldEngineerService: FieldEngineerService) {}

  // Register — admin only: only admins can provision field engineer accounts
  @UseGuards(AuthGuard('admin-jwt'))
  @Post('register')
  @Audited('engineer_created', bodyField('email'))
  @UsePipes(new ValidationPipe())
  async register(@Body() dto: RegisterEngineerDto): Promise<object> {
    return await this.fieldEngineerService.register(dto);
  }

  @Post('login')
  @AuthThrottle()
  @UsePipes(new ValidationPipe())
  async login(@Body() dto: LoginEngineerDto): Promise<object> {
    return await this.fieldEngineerService.login(dto);
  }

  @UseGuards(AuthGuard(['jwt', 'admin-jwt']))
  @Get('all')
  async getAllEngineers(): Promise<object> {
    return await this.fieldEngineerService.getAllEngineers();
  }

  // Every assignment (zone officer or admin) — lets officers see who works on what
  @UseGuards(AuthGuard(['jwt', 'admin-jwt']))
  @Get('assignments/all')
  async getAllAssignments(): Promise<object> {
    return await this.fieldEngineerService.getAllAssignments();
  }

  @UseGuards(AuthGuard(['jwt', 'admin-jwt']))
  @Post('assign')
  @Audited(
    'engineer_assigned',
    (req) =>
      `complaint #${String((req.body as { complaintId?: number })?.complaintId)}`,
    (req) =>
      `engineer #${String((req.body as { engineerId?: number })?.engineerId)}`,
  )
  @UsePipes(new ValidationPipe())
  async assignComplaint(
    @Body() dto: AssignComplaintDto,
    @Req()
    req: Request & { user?: { userId?: number; id?: number; email?: string } },
  ): Promise<object> {
    return await this.fieldEngineerService.assignComplaint(
      dto,
      actorFromPassport(req.user),
    );
  }

  @UseGuards(FieldEngineerAuthGuard)
  @Get('assignment/:assignmentId')
  async getAssignmentById(
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Req() req: EngineerRequest,
  ): Promise<object> {
    await this.fieldEngineerService.assertOwnAssignment(
      assignmentId,
      Number(req.user.id),
    );
    return await this.fieldEngineerService.getAssignmentById(assignmentId);
  }

  @UseGuards(FieldEngineerAuthGuard)
  @Patch('assignment/:assignmentId/status')
  @Audited(
    'job_status_changed',
    param('job', 'assignmentId'),
    bodyField('status'),
  )
  @UsePipes(new ValidationPipe())
  async updateStatus(
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Body() dto: UpdateAssignmentStatusDto,
    @Req() req: EngineerRequest,
  ): Promise<object> {
    await this.fieldEngineerService.assertOwnAssignment(
      assignmentId,
      Number(req.user.id),
    );

    return await this.fieldEngineerService.updateStatus(assignmentId, dto);
  }

  @UseGuards(FieldEngineerAuthGuard)
  @Post('assignment/:assignmentId/photo')
  @UseInterceptors(
    FileInterceptor('image', {
      fileFilter: (req, file, cb) => {
        if (file.originalname.match(/^.*\.(jpg|jpeg|png|webp)$/)) {
          cb(null, true);
        } else {
          cb(new MulterError('LIMIT_UNEXPECTED_FILE', 'image'), false);
        }
      },
      limits: { fileSize: 5 * 1024 * 1024 },
      storage: diskStorage({
        destination: saveTo('uploads/repairs'),
        filename: (req, file, callback) => {
          callback(null, `${Date.now()}-${file.originalname}`);
        },
      }),
    }),
  )
  async uploadRepairPhoto(
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: EngineerRequest,
    @Body('caption') caption?: string,
    @Body('kind') kind?: string,
    @Body('latitude') latitude?: string,
    @Body('longitude') longitude?: string,
    @Body('locationSource') locationSource?: string,
  ): Promise<object> {
    try {
      await this.fieldEngineerService.assertOwnAssignment(
        assignmentId,
        Number(req.user.id),
      );
      if (!file) {
        throw new HttpException(
          'Image file is required',
          HttpStatus.BAD_REQUEST,
        );
      }
      await cleanUploadedImage(file);
      const point = validPoint(latitude, longitude);
      const meta: PhotoMeta = {
        kind:
          kind === 'before' || kind === 'after' ? kind : ('progress' as const),
        hash: await photoHash(file.path),
        location: point
          ? {
              ...point,
              source: locationSource === 'photo' ? 'photo' : 'device',
            }
          : null,
      };
      const imageUrl = `uploads/repairs/${file.filename}`;
      return await this.fieldEngineerService.uploadRepairPhoto(
        assignmentId,
        imageUrl,
        caption?.slice(0, 200),
        meta,
      );
    } catch (err) {
      // Don't keep files from rejected uploads
      if (file?.path) await fs.rm(file.path, { force: true });
      throw err;
    }
  }

  @UseGuards(FieldEngineerAuthGuard)
  @Get('assignment/:assignmentId/photos')
  async getPhotos(
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Req() req: EngineerRequest,
  ): Promise<object> {
    await this.fieldEngineerService.assertOwnAssignment(
      assignmentId,
      Number(req.user.id),
    );
    return await this.fieldEngineerService.getPhotosByAssignment(assignmentId);
  }

  @UseGuards(FieldEngineerAuthGuard)
  @Post('assignment/:assignmentId/comment')
  @UsePipes(new ValidationPipe())
  async addComment(
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Body() dto: AddCommentDto,
    @Req() req: EngineerRequest,
  ): Promise<object> {
    await this.fieldEngineerService.assertOwnAssignment(
      assignmentId,
      Number(req.user.id),
    );
    // Read engineerId from the verified JWT payload — not from the request body
    return await this.fieldEngineerService.addComment(
      assignmentId,
      dto,
      req.user.id,
    );
  }

  @UseGuards(FieldEngineerAuthGuard)
  @Get('assignment/:assignmentId/comments')
  async getComments(
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Req() req: EngineerRequest,
  ): Promise<object> {
    await this.fieldEngineerService.assertOwnAssignment(
      assignmentId,
      Number(req.user.id),
    );
    return await this.fieldEngineerService.getCommentsByAssignment(
      assignmentId,
    );
  }

  @UseGuards(FieldEngineerAuthGuard)
  @Get(':engineerId/complaints')
  async getAssignedComplaints(
    @Param('engineerId', ParseIntPipe) engineerId: number,
    @Req() req: EngineerRequest,
  ): Promise<object> {
    assertSelf(req, engineerId);
    return await this.fieldEngineerService.getAssignedComplaints(engineerId);
  }

  @UseGuards(FieldEngineerAuthGuard)
  @Get(':id')
  async getEngineerById(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: EngineerRequest,
  ): Promise<object> {
    assertSelf(req, id);
    return await this.fieldEngineerService.getEngineerById(id);
  }
}

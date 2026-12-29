import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
  UseInterceptors,
  UsePipes,
  ValidationPipe,
  UploadedFile,
  HttpException,
  HttpStatus,
  ParseIntPipe,
  Req,
  Query,
  HttpCode,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AiService } from '../ai/ai.service';
import { Request } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import { diskStorage, MulterError } from 'multer';

import { CitizenService } from './citizen.service';
import { LocateService } from './locate.service';
import { CitizenAuthGuard } from './citizen-auth.guard';
import {
  RegisterCitizenDto,
  LoginCitizenDto,
  CreateCitizenComplaintDto,
  UpdateComplaintStatusDto,
  CreateFeedbackDto,
  UpdatePriorityDto,
  AiAssistDto,
  MergeComplaintDto,
  ReopenComplaintDto,
} from './DTO/citizen.dto';
import { photoHash } from '../common/photo-hash';
import { validPoint } from '../common/geo';
import { actorFromPassport } from '../activity/any-user.guard';
import { Audited, bodyField, param } from '../account/audited';
import { AuthThrottle } from '../common/throttle';
import { cleanUploadedImage } from '../common/image';
import { saveTo } from '../common/storage';

type StaffRequest = Request & {
  user?: { userId?: number; id?: number; email?: string };
};

type CitizenRequest = Request & { user: { id: number; email: string } };

/** Citizens may only touch their own data. */
function assertSelf(req: CitizenRequest, id: number) {
  if (Number(req.user?.id) !== id) {
    throw new HttpException(
      'You can only access your own data',
      HttpStatus.FORBIDDEN,
    );
  }
}

@Controller('citizen')
export class CitizenController {
  constructor(
    private readonly citizenService: CitizenService,
    private readonly ai: AiService,
    private readonly locator: LocateService,
  ) {}

  // ────────────────────────────────────────────────────────────────────────────
  // STEP 1 & 2 — Auth
  // ────────────────────────────────────────────────────────────────────────────

  // POST /citizen/register
  @Post('register')
  @AuthThrottle()
  @UsePipes(new ValidationPipe())
  async register(@Body() dto: RegisterCitizenDto): Promise<object> {
    return await this.citizenService.register(dto);
  }

  // POST /citizen/login
  @Post('login')
  @AuthThrottle()
  @UsePipes(new ValidationPipe())
  async login(@Body() dto: LoginCitizenDto): Promise<object> {
    return await this.citizenService.login(dto);
  }

  // ────────────────────────────────────────────────────────────────────────────
  // STEP 3 — Profile
  // ────────────────────────────────────────────────────────────────────────────

  // GET /citizen/profile/:id
  @UseGuards(CitizenAuthGuard)
  @Get('profile/:id')
  async getProfile(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: CitizenRequest,
  ): Promise<object> {
    assertSelf(req, id);
    return await this.citizenService.getProfile(id);
  }

  // ────────────────────────────────────────────────────────────────────────────
  // STEP 4 — Submit Complaint (with optional image upload)
  // ────────────────────────────────────────────────────────────────────────────

  // POST /citizen/complaint/submit
  // Form-data fields: corporation, zone, ward, title, description, citizenId (optional), image (optional file)
  @UseGuards(CitizenAuthGuard)
  @Post('complaint/submit')
  @Audited('complaint_created', bodyField('title'))
  @UseInterceptors(
    FileInterceptor('image', {
      fileFilter: (req, file, cb) => {
        if (file.originalname.match(/^.*\.(jpg|jpeg|png|webp)$/)) {
          cb(null, true);
        } else {
          cb(new MulterError('LIMIT_UNEXPECTED_FILE', 'image'), false);
        }
      },
      limits: { fileSize: 3 * 1024 * 1024 }, // 3 MB
      storage: diskStorage({
        destination: saveTo('uploads/complaints'),
        filename: (req, file, callback) => {
          const uniqueName = `${Date.now()}-${file.originalname}`;
          callback(null, uniqueName);
        },
      }),
    }),
  )
  async submitComplaint(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: CreateCitizenComplaintDto,
    @Req() req: CitizenRequest,
  ): Promise<object> {
    // The complaint always belongs to the logged-in citizen
    dto.citizenId = Number(req.user.id);

    await cleanUploadedImage(file);
    const imageUrl = file ? `uploads/complaints/${file.filename}` : undefined;
    const hash = file ? await photoHash(file.path) : null;
    return await this.citizenService.createComplaint(dto, imageUrl, hash);
  }

  // ────────────────────────────────────────────────────────────────────────────
  // STEP 5 — Track Complaint
  // ────────────────────────────────────────────────────────────────────────────

  // GET /citizen/complaint/track/:id
  @Get('complaint/track/:id')
  async trackComplaint(@Param('id', ParseIntPipe) id: number): Promise<object> {
    return await this.citizenService.trackComplaint(id);
  }

  // ────────────────────────────────────────────────────────────────────────────
  // STEP 6 — My Complaints
  // ────────────────────────────────────────────────────────────────────────────

  // GET /citizen/:citizenId/complaints
  @UseGuards(CitizenAuthGuard)
  @Get(':citizenId/complaints')
  async getMyComplaints(
    @Param('citizenId', ParseIntPipe) citizenId: number,
    @Req() req: CitizenRequest,
  ): Promise<object> {
    assertSelf(req, citizenId);
    return await this.citizenService.getMyComplaints(citizenId);
  }

  // ────────────────────────────────────────────────────────────────────────────
  // STEP 7 — Update Complaint Status (Officer / Admin)
  // ────────────────────────────────────────────────────────────────────────────

  // GET /citizen/complaints/all — every citizen complaint (zone officer or admin)
  @UseGuards(AuthGuard(['jwt', 'admin-jwt']))
  @Get('complaints/all')
  async getAllComplaints(): Promise<object> {
    return await this.citizenService.getAllComplaints();
  }

  // PATCH /citizen/complaint/status/:id
  @UseGuards(AuthGuard(['jwt', 'admin-jwt']))
  @Patch('complaint/status/:id')
  @Audited('complaint_status_changed', param('complaint'), bodyField('status'))
  @UsePipes(new ValidationPipe())
  async updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateComplaintStatusDto,
    @Req() req: StaffRequest,
  ): Promise<object> {
    return await this.citizenService.updateComplaintStatus(
      id,
      dto,
      actorFromPassport(req.user),
    );
  }

  // PATCH /citizen/complaint/:id/priority  { priority, dueDate? }
  @UseGuards(AuthGuard(['jwt', 'admin-jwt']))
  @Patch('complaint/:id/priority')
  @Audited(
    'complaint_priority_changed',
    param('complaint'),
    bodyField('priority'),
  )
  async updatePriority(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePriorityDto,
    @Req() req: StaffRequest,
  ): Promise<object> {
    return await this.citizenService.updatePriority(
      id,
      dto,
      actorFromPassport(req.user),
    );
  }

  // POST /citizen/complaint/:id/merge  { intoId } — officer folds a duplicate into the original
  @UseGuards(AuthGuard(['jwt', 'admin-jwt']))
  @Post('complaint/:id/merge')
  @HttpCode(200)
  @Audited('complaint_merged', param('complaint'), bodyField('intoId'))
  @UsePipes(new ValidationPipe({ transform: true }))
  async merge(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MergeComplaintDto,
    @Req() req: StaffRequest,
  ): Promise<object> {
    return await this.citizenService.mergeComplaint(
      id,
      dto.intoId,
      actorFromPassport(req.user),
    );
  }

  // POST /citizen/complaint/:id/not-duplicate — officer clears the duplicate flag
  @UseGuards(AuthGuard(['jwt', 'admin-jwt']))
  @Post('complaint/:id/not-duplicate')
  @HttpCode(200)
  async notDuplicate(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: StaffRequest,
  ): Promise<object> {
    return await this.citizenService.clearDuplicate(
      id,
      actorFromPassport(req.user),
    );
  }

  // POST /citizen/complaint/:id/reopen  { reason } — reporter says the repair didn't work
  @UseGuards(CitizenAuthGuard)
  @Post('complaint/:id/reopen')
  @HttpCode(200)
  @Audited('complaint_reopened', param('complaint'))
  @UsePipes(new ValidationPipe())
  async reopen(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReopenComplaintDto,
    @Req() req: CitizenRequest,
  ): Promise<object> {
    return await this.citizenService.reopenComplaint(
      id,
      Number(req.user.id),
      dto.reason,
    );
  }

  // POST /citizen/complaint/:id/upvote — toggles "me too"
  @UseGuards(CitizenAuthGuard)
  @Post('complaint/:id/upvote')
  async toggleUpvote(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: CitizenRequest,
  ): Promise<object> {
    return await this.citizenService.toggleUpvote(id, Number(req.user.id));
  }

  // ────────────────────────────────────────────────────────────────────────────
  // STEP 8 — Delete Complaint
  // ────────────────────────────────────────────────────────────────────────────

  // DELETE /citizen/complaint/:id
  @UseGuards(CitizenAuthGuard)
  @Delete('complaint/:id')
  @Audited('complaint_withdrawn', param('complaint'))
  async deleteComplaint(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: CitizenRequest,
  ): Promise<object> {
    const complaint = await this.citizenService.assertOwnComplaint(
      id,
      Number(req.user.id),
    );
    if (complaint.status !== 'Pending') {
      throw new HttpException(
        'Only Pending complaints can be withdrawn',
        HttpStatus.BAD_REQUEST,
      );
    }
    return await this.citizenService.deleteComplaint(id);
  }

  // ────────────────────────────────────────────────────────────────────────────
  // STEP 9 — Give Feedback
  // ────────────────────────────────────────────────────────────────────────────

  // POST /citizen/feedback
  @UseGuards(CitizenAuthGuard)
  @Post('feedback')
  @UsePipes(new ValidationPipe())
  async createFeedback(
    @Body() dto: CreateFeedbackDto,
    @Req() req: CitizenRequest,
  ): Promise<object> {
    dto.citizenId = Number(req.user.id);
    await this.citizenService.assertOwnComplaint(
      dto.complaintId,
      dto.citizenId,
    );
    return await this.citizenService.createFeedback(dto);
  }

  // ────────────────────────────────────────────────────────────────────────────
  // STEP 10 — Get Feedback for a Complaint
  // ────────────────────────────────────────────────────────────────────────────

  // GET /citizen/feedback/complaint/:complaintId
  @UseGuards(CitizenAuthGuard)
  @Get('feedback/complaint/:complaintId')
  async getFeedback(
    @Param('complaintId', ParseIntPipe) complaintId: number,
  ): Promise<object> {
    return await this.citizenService.getFeedbackByComplaint(complaintId);
  }

  // ────────────────────────────────────────────────────────────────────────────
  // STEP 11 — Location Tree (Corporation → Zone → Ward)
  // ────────────────────────────────────────────────────────────────────────────

  // GET /citizen/stats — public counts for the landing page
  @Get('stats')
  async getStats(): Promise<object> {
    return await this.citizenService.getPublicStats();
  }

  // GET /citizen/locations
  @Get('locations')
  getLocations(): object {
    return this.citizenService.getLocationTree();
  }

  // GET /citizen/my-upvotes → complaint ids the signed-in citizen said "me too" to
  @UseGuards(CitizenAuthGuard)
  @Get('my-upvotes')
  async myUpvotes(@Req() req: CitizenRequest): Promise<number[]> {
    return await this.citizenService.myUpvotes(Number(req.user.id));
  }

  // GET /citizen/transparency — public numbers per zone, no personal data
  @Get('transparency')
  async transparency(): Promise<object> {
    return await this.citizenService.transparency();
  }

  // POST /citizen/ai/assist — tidy a draft report and find likely duplicates (Claude)
  @UseGuards(CitizenAuthGuard)
  @Post('ai/assist')
  @HttpCode(200)
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  async aiAssist(@Body() dto: AiAssistDto): Promise<object> {
    return await this.ai.assist(dto);
  }

  // GET /citizen/locate?lat=&lng= — public; which corporation, zone and ward a
  // map point is in, so the report form can fill them in
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('locate')
  async locate(
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
  ): Promise<object> {
    const point = validPoint(lat, lng);
    if (!point) {
      throw new HttpException(
        'lat and lng must be a valid position',
        HttpStatus.BAD_REQUEST,
      );
    }
    return await this.locator.locate(point.lat, point.lng);
  }

  // GET /citizen/nearby?lat=&lng=&radius= — public; open reports close to a point
  @Get('nearby')
  async nearby(
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
    @Query('radius') radius?: string,
  ): Promise<object> {
    const point = validPoint(lat, lng);
    if (!point) {
      throw new HttpException(
        'lat and lng must be a valid position',
        HttpStatus.BAD_REQUEST,
      );
    }
    const r = Number(radius);
    return await this.citizenService.nearby(
      point.lat,
      point.lng,
      Number.isFinite(r) && r > 0 ? r : undefined,
    );
  }

  // GET /citizen/map — public; pinned complaints, or every complaint in an area
  @Get('map')
  async publicMap(
    @Query('corporation') corporation?: string,
    @Query('zone') zone?: string,
    @Query('ward') ward?: string,
    @Query('open') open?: string,
  ): Promise<object> {
    return await this.citizenService.publicComplaints({
      corporation,
      zone,
      ward,
      open: open === 'true',
    });
  }

  // GET /citizen/analytics — charts for officers and admins
  @UseGuards(AuthGuard(['jwt', 'admin-jwt']))
  @Get('analytics')
  async analytics(): Promise<object> {
    return await this.citizenService.analytics();
  }

  // NOTE: Keep this generic :id route LAST to avoid intercepting named routes above
  // GET /citizen/:id
  @UseGuards(CitizenAuthGuard)
  @Get(':id')
  async getCitizenById(
    @Param('id') id: string,
    @Req() req: CitizenRequest,
  ): Promise<object> {
    const parsedId = parseInt(id, 10);
    if (isNaN(parsedId)) {
      throw new HttpException('Invalid ID format', HttpStatus.BAD_REQUEST);
    }
    assertSelf(req, parsedId);
    return await this.citizenService.getProfile(parsedId);
  }
}

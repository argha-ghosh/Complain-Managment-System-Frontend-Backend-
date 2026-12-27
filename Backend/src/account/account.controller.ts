import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AccountService } from './account.service';
import { PhoneService } from './phone.service';
import { AuditService } from './audit.service';
import { AnyUserGuard, type ActorRequest } from '../activity/any-user.guard';
import { AuthThrottle, MailThrottle } from '../common/throttle';
import {
  AuditQueryDto,
  ChangePasswordDto,
  ForgotPasswordDto,
  GoogleSignInDto,
  PhoneCodeDto,
  PhoneDto,
  PreferencesDto,
  SmsLoginDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from './account.dto';

@Controller()
export class AccountController {
  constructor(
    private readonly account: AccountService,
    private readonly audit: AuditService,
    private readonly phone: PhoneService,
  ) {}

  // What the sign-in pages may offer (Google button, email features, AI helper)
  @Get('account/config')
  config() {
    return this.account.publicConfig();
  }

  @Post('account/forgot-password')
  @HttpCode(200)
  @MailThrottle()
  forgot(@Body() dto: ForgotPasswordDto) {
    return this.account.forgotPassword(dto.role, dto.email);
  }

  @Post('account/reset-password')
  @HttpCode(200)
  @AuthThrottle()
  reset(@Body() dto: ResetPasswordDto) {
    return this.account.resetPassword(dto.token, dto.password);
  }

  @Post('account/verify-email')
  @HttpCode(200)
  @AuthThrottle()
  verify(@Body() dto: VerifyEmailDto) {
    return this.account.verifyEmail(dto.token);
  }

  @Post('account/google')
  @HttpCode(200)
  @AuthThrottle()
  google(@Body() dto: GoogleSignInDto) {
    return this.account.googleSignIn(dto.role, dto.credential);
  }

  // ── Signed-in user ─────────────────────────────────────────────────────

  @UseGuards(AnyUserGuard)
  @Get('account/me')
  me(@Req() req: ActorRequest) {
    return this.account.me(req.actor);
  }

  @UseGuards(AnyUserGuard)
  @Post('account/resend-verification')
  @HttpCode(200)
  @MailThrottle()
  resend(@Req() req: ActorRequest) {
    return this.account.resendVerification(req.actor);
  }

  @UseGuards(AnyUserGuard)
  @Patch('account/preferences')
  async preferences(@Req() req: ActorRequest, @Body() dto: PreferencesDto) {
    const result: Record<string, boolean> = {};
    if (dto.emailNotifications !== undefined)
      Object.assign(
        result,
        await this.account.setPreferences(req.actor, dto.emailNotifications),
      );
    if (dto.smsNotifications !== undefined)
      Object.assign(
        result,
        await this.phone.setSmsNotifications(req.actor, dto.smsNotifications),
      );
    return result;
  }

  // ── Mobile number and text messages (citizens) ─────────────────────────

  @UseGuards(AnyUserGuard)
  @Post('account/phone/send-code')
  @HttpCode(200)
  @MailThrottle()
  sendPhoneCode(@Req() req: ActorRequest, @Body() dto: PhoneDto) {
    return this.phone.sendVerifyCode(req.actor, dto.phone);
  }

  @UseGuards(AnyUserGuard)
  @Post('account/phone/confirm')
  @HttpCode(200)
  @AuthThrottle()
  confirmPhone(@Req() req: ActorRequest, @Body() dto: PhoneCodeDto) {
    return this.phone.confirmPhone(req.actor, dto.code);
  }

  @UseGuards(AnyUserGuard)
  @Delete('account/phone')
  removePhone(@Req() req: ActorRequest) {
    return this.phone.removePhone(req.actor);
  }

  // Sign in with a code sent to a confirmed number
  @Post('account/sms-login/send-code')
  @HttpCode(200)
  @MailThrottle()
  sendLoginCode(@Body() dto: PhoneDto) {
    return this.phone.sendLoginCode(dto.phone);
  }

  @Post('account/sms-login')
  @HttpCode(200)
  @AuthThrottle()
  smsLogin(@Body() dto: SmsLoginDto) {
    return this.phone.loginWithCode(dto.phone, dto.code);
  }

  @UseGuards(AnyUserGuard)
  @Post('account/change-password')
  @HttpCode(200)
  @AuthThrottle()
  changePassword(@Req() req: ActorRequest, @Body() dto: ChangePasswordDto) {
    return this.account.changePassword(req.actor, dto.current, dto.next);
  }

  @UseGuards(AnyUserGuard)
  @Post('account/sign-out-everywhere')
  @HttpCode(200)
  signOutEverywhere(@Req() req: ActorRequest) {
    return this.account.signOutEverywhere(req.actor);
  }

  @UseGuards(AnyUserGuard)
  @Delete('account/google')
  unlinkGoogle(@Req() req: ActorRequest) {
    return this.account.unlinkGoogle(req.actor);
  }

  // ── Admin: audit log ───────────────────────────────────────────────────

  @UseGuards(AuthGuard('admin-jwt'))
  @Get('admin/audit')
  auditLog(@Query() q: AuditQueryDto) {
    return this.audit.list(q);
  }
}

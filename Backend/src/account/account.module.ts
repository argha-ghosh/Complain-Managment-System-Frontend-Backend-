import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountSettingsEntity } from './account-settings.entity';
import { AuthTokenEntity } from './auth-token.entity';
import { AuditLogEntity } from './audit-log.entity';
import { MailService } from './mail.service';
import { UsersService } from './users.service';
import { AuditService } from './audit.service';
import { SecurityService } from './security.service';
import { AccountService } from './account.service';
import { AccountController } from './account.controller';

// Global: every role's login, guard and service uses these
@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([
      AccountSettingsEntity,
      AuthTokenEntity,
      AuditLogEntity,
    ]),
  ],
  controllers: [AccountController],
  providers: [
    MailService,
    UsersService,
    AuditService,
    SecurityService,
    AccountService,
  ],
  exports: [
    MailService,
    UsersService,
    AuditService,
    SecurityService,
    AccountService,
  ],
})
export class AccountModule {}

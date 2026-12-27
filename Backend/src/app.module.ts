import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { dataSourceOptions } from './database/data-source';

import { AuthModule } from './auth/auth.module';
import { ZOfficerModule } from './Zone Officer/ZOfficer.module';

import { AdminModule } from './admin/admin.module';

//CITIZEN PART MODULES
import { CitizenModule } from './citizen/citizen.module';
import { FieldEngineerModule } from './field-engineer/field-engineer.module';

import { ActivityModule } from './activity/activity.module';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { AccountModule } from './account/account.module';
import { AuditInterceptor } from './account/audited';
import { HttpThrottlerGuard } from './common/http-throttler.guard';
import { RealtimeModule } from './realtime/realtime.module';
import { AutomationModule } from './automation/automation.module';
import { AiModule } from './ai/ai.module';
import { WaterlogModule } from './waterlog/waterlog.module';

@Module({
  imports: [
    // Load .env globally
    ConfigModule.forRoot({ isGlobal: true }),

    // Single TypeORM connection — options shared with the migration CLI
    TypeOrmModule.forRoot(dataSourceOptions),

    // Zone Officer part
    AuthModule,
    ZOfficerModule,

    // Admin part
    AdminModule,

    // Citizen part
    CitizenModule,

    // Field Engineer part
    FieldEngineerModule,

    // Notifications + complaint timeline (global)
    ActivityModule,

    // Accounts: email, password reset, Google sign-in, lockout, audit log (global)
    AccountModule,

    // Live updates over WebSockets (global)
    RealtimeModule,

    // Background jobs: deadlines and escalation
    ScheduleModule.forRoot(),
    AutomationModule,

    // Claude-powered report helper (global)
    AiModule,

    // Live waterlogging map
    WaterlogModule,

    // 300 requests a minute per IP; sign-in routes are stricter (see common/throttle.ts)
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 60_000, limit: 300 }],
    }),
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: HttpThrottlerGuard },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
  ],
})
export class AppModule {}

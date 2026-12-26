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
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

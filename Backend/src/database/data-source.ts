import * as dotenv from 'dotenv';
import * as path from 'path';
import { DataSource, DataSourceOptions } from 'typeorm';

import { ZOfficerEntity } from '../Zone Officer/Entity/ZOfficer.entity';
import { ComplaintEntity } from '../Zone Officer/Entity/complaint.entity';
import { OfficerProfileEntity } from '../Zone Officer/Entity/officer-profile.entity';
import { AdminEntity } from '../admin/Entity/admin.entity';
import { ProfileEntity } from '../admin/Entity/profile.entity';
import { ZoneOfficerEntity } from '../admin/Entity/zoneOfficer.entity';
import { CitizenEntity } from '../citizen/Entity/citizen.entity';
import { CitizenComplaintEntity } from '../citizen/Entity/citizen-complaint.entity';
import { FeedbackEntity } from '../citizen/Entity/feedback.entity';
import { ComplaintUpvoteEntity } from '../citizen/Entity/complaint-upvote.entity';
import { FieldEngineerEntity } from '../field-engineer/Entity/field-engineer.entity';
import { EngineerAssignmentEntity } from '../field-engineer/Entity/engineer-assignment.entity';
import { RepairPhotoEntity } from '../field-engineer/Entity/repair-photo.entity';
import { EngineerCommentEntity } from '../field-engineer/Entity/engineer-comment.entity';
import { NotificationEntity } from '../activity/notification.entity';
import { ComplaintEventEntity } from '../activity/complaint-event.entity';

// The TypeORM CLI runs this file directly, so it loads .env itself
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
import { ComplaintMessageEntity } from '../activity/complaint-message.entity';
import { AccountSettingsEntity } from '../account/account-settings.entity';
import { AuthTokenEntity } from '../account/auth-token.entity';
import { AuditLogEntity } from '../account/audit-log.entity';
import {
  WaterlogReportEntity,
  WaterlogVoteEntity,
} from '../waterlog/waterlog.entity';
import { FloodAlertEntity } from '../waterlog/flood-alert.entity';

export const ENTITIES = [
  ZOfficerEntity,
  ComplaintEntity,
  OfficerProfileEntity,
  AdminEntity,
  ProfileEntity,
  ZoneOfficerEntity,
  CitizenEntity,
  CitizenComplaintEntity,
  FeedbackEntity,
  ComplaintUpvoteEntity,
  FieldEngineerEntity,
  EngineerAssignmentEntity,
  RepairPhotoEntity,
  EngineerCommentEntity,
  NotificationEntity,
  ComplaintEventEntity,
  ComplaintMessageEntity,
  AccountSettingsEntity,
  AuthTokenEntity,
  AuditLogEntity,
  WaterlogReportEntity,
  WaterlogVoteEntity,
  FloodAlertEntity,
];

const isProduction = process.env.NODE_ENV === 'production';
// .ts under ts-node (CLI), .js once compiled (never the .d.ts files next to them)
const ext = __filename.endsWith('.ts') ? 'ts' : 'js';
export const MIGRATIONS = path.join(__dirname, 'migrations', `*.${ext}`);

export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  // A single connection string (Render, Railway, Neon, Supabase…) wins over the separate fields
  ...(process.env.DATABASE_URL
    ? { url: process.env.DATABASE_URL }
    : {
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT || '5432'),
        username: process.env.DB_USERNAME || 'postgres',
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
      }),
  entities: ENTITIES,
  // Automated tests apply migrations once in their own setup, not in every app
  migrations: process.env.NODE_ENV === 'test' ? [] : [MIGRATIONS],
  // Development convenience: create/alter tables from the entities.
  // Never in production unless explicitly forced — use migrations there.
  synchronize:
    process.env.TYPEORM_SYNC === 'true' &&
    (!isProduction || process.env.ALLOW_PROD_SYNC === 'true'),
  // Production applies pending migrations at start-up (set DB_MIGRATE=false to skip)
  migrationsRun: isProduction && process.env.DB_MIGRATE !== 'false',
  // Managed databases require TLS
  ssl:
    process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
};

export default new DataSource(dataSourceOptions);

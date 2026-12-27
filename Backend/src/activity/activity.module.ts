import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ActivityController } from './activity.controller';
import { ActivityService } from './activity.service';
import { AnyUserGuard } from './any-user.guard';
import { NotificationEntity } from './notification.entity';
import { ComplaintEventEntity } from './complaint-event.entity';
import { ComplaintMessageEntity } from './complaint-message.entity';

// Global so citizen, engineer and officer services can record events and notify people
@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([
      NotificationEntity,
      ComplaintEventEntity,
      ComplaintMessageEntity,
    ]),
  ],
  controllers: [ActivityController],
  providers: [ActivityService, AnyUserGuard],
  exports: [ActivityService, AnyUserGuard],
})
export class ActivityModule {}

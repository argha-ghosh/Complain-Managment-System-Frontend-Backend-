import {
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ActivityService } from './activity.service';
import { AnyUserGuard, type ActorRequest } from './any-user.guard';

@UseGuards(AnyUserGuard)
@Controller()
export class ActivityController {
  constructor(private readonly activity: ActivityService) {}

  // GET /notifications?limit=30 → { items, unread }
  @Get('notifications')
  list(@Req() req: ActorRequest, @Query('limit') limit?: string) {
    return this.activity.listFor(req.actor, Number(limit) || 30);
  }

  @Patch('notifications/read-all')
  readAll(@Req() req: ActorRequest) {
    return this.activity.markAllRead(req.actor);
  }

  @Patch('notifications/:id/read')
  read(@Req() req: ActorRequest, @Param('id', ParseIntPipe) id: number) {
    return this.activity.markRead(req.actor, id);
  }

  // Removes the caller's already-read notifications
  @Delete('notifications/read')
  clear(@Req() req: ActorRequest) {
    return this.activity.clearFor(req.actor);
  }

  // GET /complaints/:id/timeline
  @Get('complaints/:id/timeline')
  timeline(@Req() req: ActorRequest, @Param('id', ParseIntPipe) id: number) {
    return this.activity.timeline(id, req.actor);
  }
}

import {
  Body,
  Controller,
  Post,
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
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Throttle } from '@nestjs/throttler';

class PostMessageDto {
  @IsString()
  @IsNotEmpty({ message: 'Write a message first' })
  @MaxLength(2000, { message: 'Messages can be at most 2000 characters' })
  body!: string;
}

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

  // GET /complaints/:id/messages — chat thread, oldest first
  @Get('complaints/:id/messages')
  messages(@Req() req: ActorRequest, @Param('id', ParseIntPipe) id: number) {
    return this.activity.listMessages(id, req.actor);
  }

  // POST /complaints/:id/messages { body }
  @Post('complaints/:id/messages')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  send(
    @Req() req: ActorRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PostMessageDto,
  ) {
    return this.activity.postMessage(id, req.actor, dto.body);
  }
}

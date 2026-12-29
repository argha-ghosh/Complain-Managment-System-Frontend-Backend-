import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AnyUserGuard, type ActorRequest } from '../activity/any-user.guard';
import { FloodForecastService } from './flood-forecast.service';
import { WaterlogService } from './waterlog.service';
import {
  HotspotQueryDto,
  ReportWaterlogDto,
  WaterlogVoteDto,
} from './waterlog.dto';

/** Live waterlogging map: anyone can look, signed-in people can report. */
@Controller('waterlog')
export class WaterlogController {
  constructor(
    private readonly waterlog: WaterlogService,
    private readonly floods: FloodForecastService,
  ) {}

  @Get()
  live() {
    return this.waterlog.live();
  }

  @Get('hotspots')
  hotspots(@Query() q: HotspotQueryDto) {
    return this.waterlog.hotspots(q.days ?? 30);
  }

  /** Areas at risk of flooding in the next 24 hours */
  @Get('forecast')
  forecast() {
    return this.floods.current();
  }

  // 20 reports a minute per IP is plenty for real use
  @UseGuards(AnyUserGuard)
  @Post()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  report(@Req() req: ActorRequest, @Body() dto: ReportWaterlogDto) {
    return this.waterlog.report(req.actor, dto);
  }

  @UseGuards(AnyUserGuard)
  @Post(':id/vote')
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  vote(
    @Req() req: ActorRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: WaterlogVoteDto,
  ) {
    return this.waterlog.vote(req.actor, id, dto.vote, dto.depth);
  }
}

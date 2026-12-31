import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WaterlogReportEntity, WaterlogVoteEntity } from './waterlog.entity';
import { FloodAlertEntity } from './flood-alert.entity';
import { FloodForecastService } from './flood-forecast.service';
import { RainService } from './rain.service';
import { WaterlogService } from './waterlog.service';
import { WaterlogController } from './waterlog.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      WaterlogReportEntity,
      WaterlogVoteEntity,
      FloodAlertEntity,
    ]),
  ],
  controllers: [WaterlogController],
  providers: [WaterlogService, RainService, FloodForecastService],
})
export class WaterlogModule {}

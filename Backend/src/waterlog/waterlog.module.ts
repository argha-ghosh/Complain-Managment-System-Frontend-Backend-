import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WaterlogReportEntity, WaterlogVoteEntity } from './waterlog.entity';
import { WaterlogService } from './waterlog.service';
import { WaterlogController } from './waterlog.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([WaterlogReportEntity, WaterlogVoteEntity]),
  ],
  controllers: [WaterlogController],
  providers: [WaterlogService],
})
export class WaterlogModule {}

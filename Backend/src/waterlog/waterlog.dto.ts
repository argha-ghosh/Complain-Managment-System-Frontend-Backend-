import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { DEPTHS, type Depth } from './waterlog.entity';

export class ReportWaterlogDto {
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;

  @IsIn(DEPTHS as unknown as string[], {
    message: 'Choose how deep the water is: ankle, knee or waist.',
  })
  depth!: Depth;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  area?: string;
}

export class WaterlogVoteDto {
  @IsIn(['still', 'gone'])
  vote!: 'still' | 'gone';

  /** With "still": the depth now, if it changed */
  @IsOptional()
  @IsIn(DEPTHS as unknown as string[])
  depth?: Depth;
}

export class HotspotQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  days?: number;
}

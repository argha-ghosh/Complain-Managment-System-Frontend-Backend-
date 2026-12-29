import {
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';
import { StrongPassword } from '../../common/password';
import { Type } from 'class-transformer';

// Zone Officer
export class CreateZoneOfficerDto {
  @IsNotEmpty()
  @IsString()
  @Matches(/^[a-zA-Z\s]+$/, {
    message: 'Name must contain only letters and spaces',
  })
  name?: string;

  @IsNotEmpty()
  @IsString()
  @Matches(/^[a-zA-Z0-9._+-]+@gmail\.com$/, {
    message: 'Email must be a valid Gmail address',
  })
  email?: string;

  @IsNotEmpty()
  @StrongPassword()
  password?: string;

  @IsNotEmpty()
  @IsString()
  @Matches(/^\d{10,17}$/, {
    message: 'NID must be a numeric string of 10–17 digits',
  })
  nid?: string;
}

export class UpdateZoneOfficerDto {
  @IsOptional()
  @IsString()
  @Matches(/^[a-zA-Z\s]+$/, {
    message: 'Name must contain only letters and spaces',
  })
  name?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[a-zA-Z0-9._+-]+@gmail\.com$/, {
    message: 'Email must be a valid Gmail address',
  })
  email?: string;

  @IsOptional()
  @StrongPassword()
  password?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{10,17}$/, {
    message: 'NID must be a numeric string of 10–17 digits',
  })
  nid?: string;
}

// Complaint
export class CreateComplaintDto {
  // Ignored: the officer is taken from the sign-in token
  @IsOptional()
  @IsNumber()
  zoneOfficerId?: number;

  @IsNotEmpty()
  @IsString()
  @Matches(/^[a-zA-Z\s]+$/, {
    message: 'Zone name must contain only letters and spaces',
  })
  zoneName?: string;

  @IsNotEmpty()
  @IsString()
  @Matches(/^[a-zA-Z\s]+$/, {
    message: 'Area name must contain only letters and spaces',
  })
  areaName?: string;

  @IsNotEmpty()
  @IsString()
  @Matches(/^[a-zA-Z0-9\s.,!?]+$/, {
    message:
      'Description can only contain letters, numbers, spaces and basic punctuation',
  })
  description?: string;

  // Status is always set to Pending on creation — not configurable by the client
  @IsOptional()
  @IsIn(['Pending'], {
    message: 'Status must be Pending when creating a complaint',
  })
  status?: string;
}

export class UpdateComplainDto {
  @IsNotEmpty()
  @IsIn(['Pending', 'In Progress', 'Resolved', 'Rejected'], {
    message: 'Status must be one of: Pending, In Progress, Resolved, Rejected',
  })
  status?: string;
}

// Officer Profile DTO (One-to-One)
export class CreateOfficerProfileDto {
  @IsNotEmpty()
  @IsString()
  @Matches(/^[a-zA-Z\s]+$/, {
    message: 'Department must contain only letters and spaces',
  })
  department?: string;

  @IsNotEmpty()
  @IsNumber()
  experienceYears?: number;

  @IsNotEmpty()
  @IsString()
  @Type(() => String)
  joinDate?: string; // Accepted as ISO date string; TypeORM coerces to Date on save

  // Ignored: the officer is taken from the sign-in token
  @IsOptional()
  @IsNumber()
  zoneOfficerId?: number;
}

export class UpdateOfficerProfileDto {
  @IsOptional()
  @IsString()
  @Matches(/^[a-zA-Z\s]+$/, {
    message: 'Department must contain only letters and spaces',
  })
  department?: string;

  @IsOptional()
  @IsNumber()
  experienceYears?: number;

  @IsOptional()
  @IsString()
  joinDate?: string;
}

import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import type { Role } from '../activity/notification.entity';

export const ROLE_VALUES: Role[] = [
  'citizen',
  'zone_officer',
  'field_engineer',
  'admin',
];

const STRONG = /^(?=.*[A-Za-z])(?=.*\d).+$/;
const STRONG_MESSAGE =
  'Password must have at least 8 characters, with letters and numbers.';

export class ForgotPasswordDto {
  @IsIn(ROLE_VALUES)
  role!: Role;

  @IsEmail({}, { message: 'Enter a valid email address.' })
  email!: string;
}

export class ResetPasswordDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  token!: string;

  @IsString()
  @MinLength(8, { message: STRONG_MESSAGE })
  @MaxLength(100)
  @Matches(STRONG, { message: STRONG_MESSAGE })
  password!: string;
}

export class ChangePasswordDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  current?: string;

  @IsString()
  @MinLength(8, { message: STRONG_MESSAGE })
  @MaxLength(100)
  @Matches(STRONG, { message: STRONG_MESSAGE })
  next!: string;
}

export class VerifyEmailDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  token!: string;
}

export class GoogleSignInDto {
  @IsIn(ROLE_VALUES)
  role!: Role;

  @IsString()
  @IsNotEmpty()
  @MaxLength(4096)
  credential!: string;
}

export class PreferencesDto {
  @IsBoolean()
  emailNotifications!: boolean;
}

export class AuditQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  action?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  role?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  pageSize?: number;
}

import {
  IsNotEmpty,
  IsString,
  Matches,
  IsNumber,
  IsOptional,
  IsEmail,
  Min,
  Max,
  IsInt,
  IsIn,
  IsDateString,
  ValidateIf,
  MaxLength,
  MinLength,
} from 'class-validator';
import { StrongPassword } from '../../common/password';
import { Type } from 'class-transformer';

export class RegisterCitizenDto {
  @IsNotEmpty()
  @IsString()
  @Matches(/^[a-zA-Z\s]+$/, {
    message: 'Name must contain only letters and spaces',
  })
  name!: string;

  @IsNotEmpty()
  @IsEmail({}, { message: 'Enter a valid email address' })
  email!: string;

  @IsNotEmpty()
  @StrongPassword()
  password!: string;

  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{11}$/, { message: 'Phone must be 11 digits' })
  phone?: string;

  @IsOptional()
  @IsString()
  nid?: string;
}

export class LoginCitizenDto {
  @IsNotEmpty()
  @IsEmail({}, { message: 'Enter a valid email address' })
  email!: string;

  @IsNotEmpty()
  @IsString()
  password!: string;
}

export class CreateCitizenComplaintDto {
  @IsOptional()
  @IsNumber()
  citizenId?: number;

  // Location Hierarchy
  @IsNotEmpty()
  @IsString()
  corporation!: string; // e.g. "Dhaka North City Corporation"

  @IsNotEmpty()
  @IsString()
  zone!: string; // e.g. "Zone-1"

  @IsNotEmpty()
  @IsString()
  ward!: string; // e.g. "Ward 19"

  // Neighbourhood or landmark inside the ward, e.g. "Banani"
  @IsOptional()
  @IsString()
  @MaxLength(120)
  area?: string;

  // Complaint Info
  @IsNotEmpty()
  @IsString()
  @Matches(/^[a-zA-Z0-9\s.,!?-]+$/, {
    message: 'Title contains invalid characters',
  })
  title!: string;

  @IsNotEmpty()
  @IsString()
  description!: string;

  // Optional map pin (sent as form-data strings, converted to numbers)
  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Latitude must be a number' })
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Longitude must be a number' })
  @Min(-180)
  @Max(180)
  longitude?: number;
}

export const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'] as const;

export class UpdatePriorityDto {
  @IsNotEmpty()
  @IsIn(PRIORITIES, { message: 'Priority must be Low, Medium, High or Urgent' })
  priority!: string;

  // null clears the deadline
  @IsOptional()
  @ValidateIf((o: UpdatePriorityDto) => o.dueDate !== null)
  @IsDateString({}, { message: 'Due date must be a date (YYYY-MM-DD)' })
  dueDate?: string | null;
}

export class UpdateComplaintStatusDto {
  @IsNotEmpty()
  @IsString()
  @Matches(/^(Pending|In Progress|Resolved|Rejected)$/, {
    message: 'Status must be: Pending | In Progress | Resolved | Rejected',
  })
  status!: string;
}

export class CreateFeedbackDto {
  @IsNotEmpty()
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsOptional()
  @IsString()
  comment?: string;

  @IsNotEmpty()
  @IsNumber()
  complaintId!: number;

  // Set from the citizen's token by the controller
  @IsOptional()
  @IsNumber()
  citizenId!: number;
}

export class AiAssistDto {
  @IsString()
  @IsNotEmpty({ message: 'Write a short title first' })
  @MaxLength(200)
  title!: string;

  @IsString()
  @IsNotEmpty({ message: 'Describe the problem first' })
  @MaxLength(4000)
  description!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  corporation?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  zone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  ward?: string;
}

export class MergeComplaintDto {
  @Type(() => Number)
  @IsInt({ message: 'Give the number of the original report' })
  @Min(1)
  intoId!: number;
}

export class ReopenComplaintDto {
  @IsString()
  @MinLength(10, {
    message: "Tell us what's still wrong (at least 10 characters)",
  })
  @MaxLength(1000)
  reason!: string;
}

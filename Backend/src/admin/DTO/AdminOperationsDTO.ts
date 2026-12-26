import {
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

export class CreateManagedOfficerDTO {
  @IsNotEmpty()
  @IsInt()
  adminId!: number;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  zone?: string;
}

export class CreateProfileDTO {
  @IsNotEmpty()
  @IsInt()
  adminId!: number;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  department?: string;
}

export class SendMailDTO {
  @IsNotEmpty()
  @IsEmail({}, { message: 'Enter a valid email address' })
  email!: string;

  @IsNotEmpty()
  @IsString()
  subject!: string;

  @IsNotEmpty()
  @IsString()
  text!: string;
}

export class UpdateManagedOfficerDTO {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Name cannot be empty' })
  name?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Zone cannot be empty' })
  zone?: string;
}

export class UpdateProfileDTO {
  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  department?: string;
}

// Every field optional: only what is sent is changed
export class UpdateAdminDTO {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Name cannot be empty.' })
  name?: string;

  @IsOptional()
  @IsIn(['male', 'female'], { message: 'Invalid gender' })
  gender?: string;

  @IsOptional()
  @Matches(/^01[0-9]{9}$/, {
    message: 'Phone number must start with 01 and be 11 digits long.',
  })
  phone_number?: string;

  @IsOptional()
  @MinLength(6, { message: 'Password must be at least 6 characters long.' })
  @Matches(/[A-Z]/, {
    message: 'Password must contain at least one uppercase letter.',
  })
  password?: string;
}

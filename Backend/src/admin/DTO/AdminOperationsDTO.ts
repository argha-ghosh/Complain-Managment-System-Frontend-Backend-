import { IsEmail, IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';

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

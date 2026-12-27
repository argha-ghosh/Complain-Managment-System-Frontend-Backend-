import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { StrongPassword } from '../../common/password';

export class RegisterEngineerDto {
  @IsNotEmpty()
  @IsString()
  name!: string;

  @IsNotEmpty()
  @IsEmail({}, { message: 'Enter a valid email address' })
  email!: string;

  @IsNotEmpty()
  @StrongPassword()
  password!: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  specialization?: string;
}

export class LoginEngineerDto {
  @IsNotEmpty()
  @IsEmail({}, { message: 'Enter a valid email address' })
  email!: string;

  @IsNotEmpty()
  @IsString()
  password!: string;
}

export class AssignComplaintDto {
  @IsNotEmpty()
  @IsNumber()
  engineerId!: number;

  @IsNotEmpty()
  @IsNumber()
  complaintId!: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class AddCommentDto {
  @IsNotEmpty()
  @IsString()
  comment!: string;
  // engineerId is read from the JWT payload in the controller, not from the request body
}

export class UpdateAssignmentStatusDto {
  @IsNotEmpty()
  @IsIn(['Assigned', 'In Progress', 'Resolved'], {
    message: 'Status must be one of: Assigned, In Progress, Resolved',
  })
  status!: string;
}

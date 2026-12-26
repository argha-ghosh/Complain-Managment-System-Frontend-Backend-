import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

// Sign-in only needs email + password (AdminDTO also requires name, gender, phone…)
export class AdminLoginDTO {
  @IsNotEmpty({ message: 'Email is required.' })
  @IsEmail({}, { message: 'Invalid email format.' })
  email!: string;

  @IsNotEmpty({ message: 'Password is required.' })
  @IsString()
  password!: string;
}

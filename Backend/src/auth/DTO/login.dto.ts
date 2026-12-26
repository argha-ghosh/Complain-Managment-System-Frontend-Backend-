import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class LoginDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsNotEmpty()
  @IsString()
  @Matches(/^[a-zA-Z0-9._+-]+@gmail\.com$/, {
    message: 'Email must be a valid Gmail address',
  })
  email!: string;

  @IsNotEmpty()
  @IsString()
  password!: string;
}

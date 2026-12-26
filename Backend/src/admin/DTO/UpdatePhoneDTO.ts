import { IsOptional, IsString, Matches } from 'class-validator';

export class UpdatePhoneDTO {
  @IsOptional()
  @IsString()
  @Matches(/^01[0-9]{9}$/, {
    message: 'Phone number must start with 01 and be 11 digits long.',
  })
  phone_number?: string;
}

import { applyDecorators } from '@nestjs/common';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export const PASSWORD_RULE =
  'Password must have at least 8 characters, with letters and numbers.';

/** The same rule the website checks: 8+ characters with letters and numbers. */
export const StrongPassword = () =>
  applyDecorators(
    IsString(),
    MinLength(8, { message: PASSWORD_RULE }),
    // bcrypt only looks at the first 72 bytes
    MaxLength(72, { message: 'Password must be at most 72 characters.' }),
    Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, { message: PASSWORD_RULE }),
  );

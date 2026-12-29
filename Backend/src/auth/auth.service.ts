import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { ZOfficerService } from '../Zone Officer/ZOfficer.service';
import { LoginDto } from './DTO/login.dto';
import { ZOfficerEntity } from '../Zone Officer/Entity/ZOfficer.entity';
import { SecurityService } from '../account/security.service';
import { PENDING_OFFICER_MESSAGE } from '../account/users.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly zOfficerService: ZOfficerService,
    private readonly jwtService: JwtService,
    private readonly security: SecurityService,
  ) {}

  async login(dto: LoginDto) {
    const user: ZOfficerEntity | null = await this.zOfficerService.findByEmail(
      dto.email,
    );
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const record = {
      role: 'zone_officer' as const,
      id: user.id,
      name: user.name,
      email: user.email,
    };
    await this.security.assertNotLocked('zone_officer', record.id);
    if (!user.password) {
      throw new UnauthorizedException(
        'This account signs in with Google. Use "Continue with Google", or reset your password to set one.',
      );
    }

    const stored = user.password;
    let match = await bcrypt.compare(dto.password, stored);

    if (!match && !stored.startsWith('$2')) {
      // Legacy plain-text password — verify once, then upgrade to bcrypt hash
      if (stored === dto.password) {
        match = true;
        const hashed = await bcrypt.hash(dto.password, 10);
        if (user.id) {
          await this.zOfficerService.setPasswordHash(user.id, hashed);
        }
      }
    }

    if (!match) {
      await this.security.loginFailed(record);
      throw new UnauthorizedException('Invalid email or password');
    }
    // Checked after the password, so strangers can't find out who has signed up
    if (user.pendingApproval) {
      throw new ForbiddenException(PENDING_OFFICER_MESSAGE);
    }
    await this.security.loginSucceeded(record);

    const payload = { sub: user.id, email: user.email };
    const access_token = await this.jwtService.signAsync(payload);
    return {
      access_token,
      user: { id: user.id, name: user.name, email: user.email },
    };
  }

  async getProfile(userId: number) {
    const user = await this.zOfficerService.findOne(userId);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return user;
  }
}

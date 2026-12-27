import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { requireConfigValue } from '../common/jwt-secret';
import { SecurityService } from '../account/security.service';

export type JwtPayload = {
  sub: number;
  email: string;
  role?: string;
  iat?: number;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService,
    private readonly security: SecurityService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: requireConfigValue(config, 'JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload) {
    if (payload?.sub == null || !payload?.email) {
      throw new UnauthorizedException();
    }
    // Reject tokens issued for citizen or field_engineer roles —
    // those roles use their own custom guards (CitizenAuthGuard / FieldEngineerAuthGuard).
    // Only zone_officer tokens (no role claim, or role === 'zone_officer') should pass
    // the Passport 'jwt' strategy used on ZoneOfficer and admin-proxied routes.
    if (payload.role && payload.role !== 'zone_officer') {
      throw new UnauthorizedException('Access denied for this role');
    }
    await this.security.assertSessionValid(
      'zone_officer',
      Number(payload.sub),
      payload.iat,
    );
    return { userId: payload.sub, email: payload.email };
  }
}

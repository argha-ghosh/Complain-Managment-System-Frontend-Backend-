import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { requireConfigValue } from '../common/jwt-secret';

export type JwtPayload = { sub: number; email: string; role?: string };

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: requireConfigValue(config, 'JWT_SECRET'),
    });
  }

  validate(payload: JwtPayload) {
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
    return { userId: payload.sub, email: payload.email };
  }
}

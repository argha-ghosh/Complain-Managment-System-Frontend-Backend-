import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { requireConfigValue } from '../../common/jwt-secret';
import { SecurityService } from '../../account/security.service';

type AdminJwtPayload = {
  sub?: number;
  id?: number;
  email?: string;
  iat?: number;
};

// Named 'admin-jwt' so it does not conflict with the 'jwt' strategy in the auth module
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'admin-jwt') {
  constructor(
    config: ConfigService,
    private readonly security: SecurityService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: requireConfigValue(config, 'ADMIN_JWT_SECRET'),
    });
  }

  async validate(payload: AdminJwtPayload) {
    const id = payload.sub ?? payload.id;
    if (id == null || !payload.email) {
      throw new UnauthorizedException();
    }
    await this.security.assertSessionValid('admin', Number(id), payload.iat);
    return { id, email: payload.email };
  }
}

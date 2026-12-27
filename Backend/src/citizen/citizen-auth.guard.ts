import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import * as jwt from 'jsonwebtoken';
import { requireEnvValue } from '../common/jwt-secret';
import { SecurityService } from '../account/security.service';

type CitizenPayload = {
  id: number;
  email: string;
  role: string;
};

@Injectable()
export class CitizenAuthGuard implements CanActivate {
  constructor(private readonly security: SecurityService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const authHeader = request.headers.authorization;
    const token = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7)
      : undefined;

    if (!token) {
      throw new UnauthorizedException('Bearer token is required');
    }

    let payload: jwt.JwtPayload | string;
    try {
      payload = jwt.verify(token, requireEnvValue('JWT_SECRET'));
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }

    if (
      typeof payload !== 'object' ||
      payload === null ||
      (payload as CitizenPayload).role !== 'citizen'
    ) {
      throw new UnauthorizedException('Invalid citizen token');
    }

    const claims = payload;

    await this.security.assertSessionValid(
      'citizen',
      Number(claims.id ?? claims.sub),
      claims.iat,
    );

    request.user = payload;
    return true;
  }
}

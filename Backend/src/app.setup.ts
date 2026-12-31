import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { requestContext } from './common/request-context';
import { corsOrigins } from './common/cors';
import { prepareStorage, storagePath } from './common/storage';

/** Everything the HTTP app needs before it listens; shared by main.ts and the tests. */
export function configureApp(app: NestExpressApplication) {
  // Never advertise the framework, and send safe headers on every response
  app.disable('x-powered-by');
  app.use(securityHeaders);

  // Remembers the caller's IP for sign-in checks and the audit log
  app.use(requestContext);

  // Global validation pipe — enforces class-validator decorators on all endpoints
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // strip unknown properties
      forbidNonWhitelisted: false, // don't throw on extra fields (backwards-compat)
      transform: true, // auto-transform payloads to DTO types
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // CORS — origin driven by CORS_ORIGIN env var (falls back to localhost:5000 for local dev)
  // Several origins may be given comma-separated, e.g. "https://app.example.com,http://localhost:5000"
  const origins = corsOrigins();
  app.enableCors({
    origin: origins.length === 1 ? origins[0] : origins,
    methods: 'GET,POST,PUT,PATCH,DELETE',
    credentials: true,
  });

  // Uploaded photos (complaints, repairs, profile pictures). ID scans live in
  // the storage folder's private/ part and are never served from here.
  prepareStorage();
  app.useStaticAssets(storagePath('uploads'), {
    index: false,
    dotfiles: 'deny',
    maxAge: '7d',
  });

  // Behind a hosting proxy (Render, Railway, Nginx) so req.ip / secure cookies work
  app.set('trust proxy', 1);
}

/**
 * The API only returns JSON and photos, so it can lock everything down: no
 * framing, no scripts, no guessing of file types. Photos stay loadable by the
 * website on its own address (Cross-Origin-Resource-Policy: cross-origin).
 */
function securityHeaders(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; img-src 'self'; frame-ancestors 'none'",
  );
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains',
    );
  }
  next();
}

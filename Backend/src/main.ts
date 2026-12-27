import * as dotenv from 'dotenv';
import * as path from 'path';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import session from 'express-session';
import { requireEnvValue } from './common/jwt-secret';
import { requestContext } from './common/request-context';
import { corsOrigins } from './common/cors';

// Load environment variables first
dotenv.config({ path: path.resolve(__dirname, '../.env') });

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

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

  // Static file serving for uploaded images (admin profile photos, NID images)
  app.useStaticAssets(join(__dirname, '..', 'uploads'));

  // Session (used by admin part)
  app.use(
    session({
      secret: requireEnvValue('SESSION_SECRET'),
      resave: false,
      saveUninitialized: false,
    }),
  );

  // Behind a hosting proxy (Render, Railway, Nginx) so req.ip / secure cookies work
  app.set('trust proxy', 1);

  const port = Number(process.env.PORT) || 3000;
  await app.listen(port, '0.0.0.0');
  console.log(`API listening on port ${port}`);
}
void bootstrap();

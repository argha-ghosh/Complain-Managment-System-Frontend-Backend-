import * as dotenv from 'dotenv';
import * as path from 'path';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import session from 'express-session';
import { requireEnvValue } from './common/jwt-secret';

// Load environment variables first
dotenv.config({ path: path.resolve(__dirname, '../.env') });

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Global validation pipe — enforces class-validator decorators on all endpoints
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,          // strip unknown properties
      forbidNonWhitelisted: false, // don't throw on extra fields (backwards-compat)
      transform: true,          // auto-transform payloads to DTO types
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // CORS — origin driven by CORS_ORIGIN env var (falls back to localhost:5000 for local dev)
  app.enableCors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5000',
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

  await app.listen(3000);
}
void bootstrap();

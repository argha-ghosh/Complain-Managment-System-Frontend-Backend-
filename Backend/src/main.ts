import * as dotenv from 'dotenv';
import * as path from 'path';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { NestExpressApplication } from '@nestjs/platform-express';
import { configureApp } from './app.setup';

// Load environment variables first
dotenv.config({ path: path.resolve(__dirname, '../.env') });

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureApp(app);
  // On a redeploy the host sends SIGTERM: finish requests, stop the timed jobs
  // and close the database connections instead of being cut off mid-write
  app.enableShutdownHooks();

  const port = Number(process.env.PORT) || 3000;
  await app.listen(port, '0.0.0.0');
  console.log(`API listening on port ${port}`);
}

// Log stray async errors instead of letting them pass silently
const describe = (err: unknown) =>
  err instanceof Error ? (err.stack ?? err.message) : JSON.stringify(err);

process.on('unhandledRejection', (reason) => {
  Logger.error(`Unhandled promise rejection: ${describe(reason)}`, 'Process');
});

bootstrap().catch((err: unknown) => {
  Logger.error(`API failed to start: ${describe(err)}`, 'Process');
  process.exit(1);
});

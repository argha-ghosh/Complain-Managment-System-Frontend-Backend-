import * as dotenv from 'dotenv';
import * as os from 'os';
import * as path from 'path';

/** Uploads go to a throwaway folder, never the real storage folder. */
export const TEST_STORAGE_DIR = path.join(os.tmpdir(), 'apwd-test-storage');

/**
 * Settings for automated tests. Every module also loads Backend/.env on its own, and
 * dotenv never overwrites a value that is already set, so anything risky is fixed
 * here first: a separate database, and no real email, SMS, Google, AI or Pusher.
 */
export function applyTestEnv() {
  const fixed: Record<string, string> = {
    NODE_ENV: 'test',
    // Never the development database
    DB_NAME: process.env.TEST_DB_NAME || 'apwd_test',
    DATABASE_URL: '',
    DB_SSL: 'false',
    TYPEORM_SYNC: 'false',
    STORAGE_DIR: TEST_STORAGE_DIR,
    JWT_SECRET: 'test-jwt-secret-not-for-production',
    ADMIN_JWT_SECRET: 'test-admin-jwt-secret-not-for-production',
    CORS_ORIGIN: 'http://localhost:5000',
    FRONTEND_URL: 'http://localhost:5000',
    // Nothing leaves the machine
    MAIL_DISABLED: 'true',
    GMAIL_USER: '',
    GMAIL_PASSWORD: '',
    SMS_PROVIDER: 'log',
    SMS_API_KEY: '',
    SMS_SENDER_ID: '',
    GOOGLE_CLIENT_ID: '',
    ANTHROPIC_API_KEY: '',
    AI_ENABLED: 'false',
    PUSHER_APP_ID: '',
    PUSHER_KEY: '',
    PUSHER_SECRET_KEY: '',
    PUSHER_CHANNELS_SECRET: '',
    PUSHER_INSTANCE_ID: '',
    ESCALATION_ENABLED: 'false',
    FLOOD_WARNINGS_ENABLED: 'false',
    THROTTLE_DISABLED: 'true',
  };
  for (const [key, value] of Object.entries(fixed)) process.env[key] = value;

  // Database host and login: CI sets them; on a developer's machine they come from .env
  dotenv.config({ path: path.resolve(__dirname, '../.env'), quiet: true });

  if (!/_test$/.test(process.env.DB_NAME ?? '')) {
    throw new Error(
      `Refusing to run tests against "${process.env.DB_NAME}": the database name must end in _test.`,
    );
  }
  return process.env.DB_NAME;
}

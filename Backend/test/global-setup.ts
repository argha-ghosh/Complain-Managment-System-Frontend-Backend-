import { Client } from 'pg';
import { applyTestEnv } from './test-env';

/**
 * Runs once before all suites: creates the test database if needed, wipes it,
 * applies every migration from scratch, then checks the result matches the
 * entities exactly (so a forgotten migration fails the build).
 */
export default async function globalSetup() {
  const dbName = applyTestEnv();
  const conn = {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD,
  };

  const admin = new Client({ ...conn, database: 'postgres' });
  await admin.connect();
  const exists = await admin.query(
    'SELECT 1 FROM pg_database WHERE datname = $1',
    [dbName],
  );
  if (!exists.rowCount) await admin.query(`CREATE DATABASE "${dbName}"`);
  await admin.end();

  const db = new Client({ ...conn, database: dbName });
  await db.connect();
  await db.query('DROP SCHEMA public CASCADE');
  await db.query('CREATE SCHEMA public');
  await db.end();

  // Migrations are .ts files that TypeORM loads itself

  require('ts-node').register({ transpileOnly: true });

  const { dataSourceOptions, MIGRATIONS } =
    require('../src/database/data-source') as typeof import('../src/database/data-source');

  const { DataSource } = require('typeorm') as typeof import('typeorm');
  const dataSource = new DataSource({
    ...dataSourceOptions,
    migrations: [MIGRATIONS],
  });
  await dataSource.initialize();
  try {
    await dataSource.runMigrations({ transaction: 'each' });
    const pending = await dataSource.driver.createSchemaBuilder().log();
    if (pending.upQueries.length) {
      const sql = pending.upQueries.map((q) => `  ${q.query}`).join('\n');
      throw new Error(
        `The migrations do not match the entities. Missing changes:\n${sql}`,
      );
    }
  } finally {
    await dataSource.destroy();
  }
}

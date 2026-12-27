import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * SMS updates (confirmed phone numbers, 6-digit codes) and the live
 * waterlogging map. IF [NOT] EXISTS keeps it safe on databases that
 * development sync already changed; names match what TypeORM generates.
 */
export class SmsAndWaterlogMap1798370000000 implements MigrationInterface {
  name = 'SmsAndWaterlogMap1798370000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "account_settings"
        ADD COLUMN IF NOT EXISTS "phone" character varying(13),
        ADD COLUMN IF NOT EXISTS "phoneVerifiedAt" TIMESTAMP WITH TIME ZONE,
        ADD COLUMN IF NOT EXISTS "smsNotifications" boolean NOT NULL DEFAULT false`);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_7f42f6ab93f878e08b996237ba" ON "account_settings" ("phone")`,
    );
    await queryRunner.query(`
      ALTER TABLE "auth_token"
        ADD COLUMN IF NOT EXISTS "codeHash" character varying(64),
        ADD COLUMN IF NOT EXISTS "target" character varying(13),
        ADD COLUMN IF NOT EXISTS "attempts" integer NOT NULL DEFAULT '0'`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "waterlog_report" (
        "id" SERIAL NOT NULL,
        "latitude" double precision NOT NULL,
        "longitude" double precision NOT NULL,
        "depth" character varying(10) NOT NULL,
        "area" character varying(120),
        "reporterRole" character varying(20) NOT NULL,
        "reporterId" integer NOT NULL,
        "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL,
        "clearedAt" TIMESTAMP WITH TIME ZONE,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_78bf955fded630972fc9eab467b" PRIMARY KEY ("id"))`);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_365e21f68aee21c93effc0852e" ON "waterlog_report" ("expiresAt")`,
    );
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "waterlog_vote" (
        "id" SERIAL NOT NULL,
        "reportId" integer NOT NULL,
        "role" character varying(20) NOT NULL,
        "userId" integer NOT NULL,
        "vote" character varying(5) NOT NULL,
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_4eeec7c78ff5e6bf31d33d75023" UNIQUE ("reportId", "role", "userId"),
        CONSTRAINT "PK_39cb419a0b5d88e1d7886d092a0" PRIMARY KEY ("id"))`);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_8d390484b6d3fd898ffc2ab85b" ON "waterlog_vote" ("reportId")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "waterlog_vote"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "waterlog_report"`);
    await queryRunner.query(`
      ALTER TABLE "auth_token"
        DROP COLUMN IF EXISTS "attempts",
        DROP COLUMN IF EXISTS "target",
        DROP COLUMN IF EXISTS "codeHash"`);
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_7f42f6ab93f878e08b996237ba"`,
    );
    await queryRunner.query(`
      ALTER TABLE "account_settings"
        DROP COLUMN IF EXISTS "smsNotifications",
        DROP COLUMN IF EXISTS "phoneVerifiedAt",
        DROP COLUMN IF EXISTS "phone"`);
  }
}

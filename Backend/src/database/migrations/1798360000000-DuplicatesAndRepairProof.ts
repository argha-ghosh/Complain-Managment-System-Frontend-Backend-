import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Duplicate detection (photo fingerprints, "possible duplicate" flags, merging)
 * and proof of repair (located before/after photos, reopening a failed repair).
 * IF [NOT] EXISTS keeps it safe on databases that development sync already changed.
 */
export class DuplicatesAndRepairProof1798360000000 implements MigrationInterface {
  name = 'DuplicatesAndRepairProof1798360000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "citizen_complaint"
        ADD COLUMN IF NOT EXISTS "imageHash" character varying(16),
        ADD COLUMN IF NOT EXISTS "duplicateOfId" integer,
        ADD COLUMN IF NOT EXISTS "duplicateReason" character varying(10),
        ADD COLUMN IF NOT EXISTS "mergedIntoId" integer,
        ADD COLUMN IF NOT EXISTS "repairProof" character varying(20),
        ADD COLUMN IF NOT EXISTS "reopenCount" integer NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "reopenedAt" TIMESTAMP WITH TIME ZONE,
        ADD COLUMN IF NOT EXISTS "reopenReason" text`);
    await queryRunner.query(`
      ALTER TABLE "repair_photo"
        ADD COLUMN IF NOT EXISTS "kind" character varying(10) NOT NULL DEFAULT 'progress',
        ADD COLUMN IF NOT EXISTS "imageHash" character varying(16),
        ADD COLUMN IF NOT EXISTS "latitude" double precision,
        ADD COLUMN IF NOT EXISTS "longitude" double precision,
        ADD COLUMN IF NOT EXISTS "locationSource" character varying(10),
        ADD COLUMN IF NOT EXISTS "distanceMeters" integer`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "repair_photo"
        DROP COLUMN IF EXISTS "distanceMeters",
        DROP COLUMN IF EXISTS "locationSource",
        DROP COLUMN IF EXISTS "longitude",
        DROP COLUMN IF EXISTS "latitude",
        DROP COLUMN IF EXISTS "imageHash",
        DROP COLUMN IF EXISTS "kind"`);
    await queryRunner.query(`
      ALTER TABLE "citizen_complaint"
        DROP COLUMN IF EXISTS "reopenReason",
        DROP COLUMN IF EXISTS "reopenedAt",
        DROP COLUMN IF EXISTS "reopenCount",
        DROP COLUMN IF EXISTS "repairProof",
        DROP COLUMN IF EXISTS "mergedIntoId",
        DROP COLUMN IF EXISTS "duplicateReason",
        DROP COLUMN IF EXISTS "duplicateOfId",
        DROP COLUMN IF EXISTS "imageHash"`);
  }
}

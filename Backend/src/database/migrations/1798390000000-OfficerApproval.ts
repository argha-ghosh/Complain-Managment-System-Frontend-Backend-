import { MigrationInterface, QueryRunner } from 'typeorm';

/** Officers who sign up wait for an admin. Existing officers stay approved. */
export class OfficerApproval1798390000000 implements MigrationInterface {
  name = 'OfficerApproval1798390000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "zone_officer" ADD COLUMN IF NOT EXISTS "pendingApproval" boolean NOT NULL DEFAULT false`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "zone_officer" DROP COLUMN IF EXISTS "pendingApproval"`,
    );
  }
}

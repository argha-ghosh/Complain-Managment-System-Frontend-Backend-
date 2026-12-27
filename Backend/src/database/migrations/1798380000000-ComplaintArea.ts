import { MigrationInterface, QueryRunner } from 'typeorm';

/** Neighbourhood or landmark inside the ward, picked on the report form. */
export class ComplaintArea1798380000000 implements MigrationInterface {
  name = 'ComplaintArea1798380000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "citizen_complaint" ADD COLUMN IF NOT EXISTS "area" character varying(120)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "citizen_complaint" DROP COLUMN IF EXISTS "area"`,
    );
  }
}

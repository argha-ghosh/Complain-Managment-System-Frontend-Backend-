import { MigrationInterface, QueryRunner } from 'typeorm';

/** Flood warnings already sent, so an area isn't warned about every hour. */
export class FloodAlerts1798400000000 implements MigrationInterface {
  name = 'FloodAlerts1798400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "flood_alert" (
        "id" SERIAL NOT NULL,
        "latitude" double precision NOT NULL,
        "longitude" double precision NOT NULL,
        "area" character varying(120),
        "rainMm" double precision NOT NULL,
        "rainAt" TIMESTAMP WITH TIME ZONE NOT NULL,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_870974d233d23786cc8a2f99b41" PRIMARY KEY ("id"))`);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_7e9acf1616a6fa41e72aceb2b1" ON "flood_alert" ("createdAt")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "flood_alert"`);
  }
}

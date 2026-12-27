import { MigrationInterface, QueryRunner } from 'typeorm';

export class AccountsRealtimeAiAutomation1798345099067 implements MigrationInterface {
  name = 'AccountsRealtimeAiAutomation1798345099067';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "complaint_message" ("id" SERIAL NOT NULL, "complaintId" integer NOT NULL, "senderRole" character varying(20) NOT NULL, "senderId" integer NOT NULL, "senderName" character varying NOT NULL, "body" text NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_4c6a4405221e0d37e1a204ab65d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_388de008d28514ad56f598c04c" ON "complaint_message" ("complaintId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "account_settings" ("id" SERIAL NOT NULL, "role" character varying(20) NOT NULL, "userId" integer NOT NULL, "googleSub" character varying(64), "emailNotifications" boolean NOT NULL DEFAULT true, "sessionsRevokedAt" TIMESTAMP WITH TIME ZONE, "failedLogins" integer NOT NULL DEFAULT '0', "lockedUntil" TIMESTAMP WITH TIME ZONE, "lastLoginAt" TIMESTAMP WITH TIME ZONE, "lastLoginIp" character varying(64), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_f928105ac3ea589865ec07272c7" UNIQUE ("role", "userId"), CONSTRAINT "PK_cede89a31d2392a1064087af67a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c951bc54f70c1df9c6595a49b7" ON "account_settings" ("googleSub") `,
    );
    await queryRunner.query(
      `CREATE TABLE "auth_token" ("id" SERIAL NOT NULL, "purpose" character varying(20) NOT NULL, "role" character varying(20) NOT NULL, "userId" integer NOT NULL, "tokenHash" character varying(64) NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "usedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_4572ff5d1264c4a523f01aa86a0" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_7634f50cfa7ac8e4e4d5f31e35" ON "auth_token" ("tokenHash") `,
    );
    await queryRunner.query(
      `CREATE TABLE "audit_log" ("id" SERIAL NOT NULL, "action" character varying(60) NOT NULL, "actorRole" character varying(20), "actorId" integer, "actorName" character varying, "target" character varying, "details" text, "ip" character varying(64), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_07fefa57f7f5ab8fc3f52b3ed0b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_951e6339a77994dfbad976b35c" ON "audit_log" ("action") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_78e013ffae12f5a1fc1dbefff9" ON "audit_log" ("createdAt") `,
    );
    await queryRunner.query(
      `ALTER TABLE "citizen_complaint" ADD "escalatedAt" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "citizen_complaint" ADD "dueReminderAt" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "citizen_complaint" ADD "category" character varying(40)`,
    );
    await queryRunner.query(
      `ALTER TABLE "citizen_complaint" ADD "aiPriority" character varying(10)`,
    );
    await queryRunner.query(
      `ALTER TABLE "citizen_complaint" ADD "aiSummary" text`,
    );
    await queryRunner.query(
      `ALTER TABLE "citizen" ADD "emailVerified" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `ALTER TABLE "complaint_message" ADD CONSTRAINT "FK_0d0aa2ab7a107ddff3ec8df1126" FOREIGN KEY ("complaintId") REFERENCES "citizen_complaint"("complaintId") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "complaint_message" DROP CONSTRAINT "FK_0d0aa2ab7a107ddff3ec8df1126"`,
    );
    await queryRunner.query(
      `ALTER TABLE "citizen" DROP COLUMN "emailVerified"`,
    );
    await queryRunner.query(
      `ALTER TABLE "citizen_complaint" DROP COLUMN "aiSummary"`,
    );
    await queryRunner.query(
      `ALTER TABLE "citizen_complaint" DROP COLUMN "aiPriority"`,
    );
    await queryRunner.query(
      `ALTER TABLE "citizen_complaint" DROP COLUMN "category"`,
    );
    await queryRunner.query(
      `ALTER TABLE "citizen_complaint" DROP COLUMN "dueReminderAt"`,
    );
    await queryRunner.query(
      `ALTER TABLE "citizen_complaint" DROP COLUMN "escalatedAt"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_78e013ffae12f5a1fc1dbefff9"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_951e6339a77994dfbad976b35c"`,
    );
    await queryRunner.query(`DROP TABLE "audit_log"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_7634f50cfa7ac8e4e4d5f31e35"`,
    );
    await queryRunner.query(`DROP TABLE "auth_token"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_c951bc54f70c1df9c6595a49b7"`,
    );
    await queryRunner.query(`DROP TABLE "account_settings"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_388de008d28514ad56f598c04c"`,
    );
    await queryRunner.query(`DROP TABLE "complaint_message"`);
  }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1798305517476 implements MigrationInterface {
  name = 'InitialSchema1798305517476';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "complaint" ("complaintId" SERIAL NOT NULL, "zoneOfficerId" integer, "zoneName" character varying, "areaName" character varying, "description" character varying, "status" character varying NOT NULL DEFAULT 'Pending', CONSTRAINT "PK_906914ee8e321935c449e07766f" PRIMARY KEY ("complaintId"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "officer_profile" ("profileId" SERIAL NOT NULL, "zoneOfficerId" integer, "department" character varying, "experienceYears" integer, "joinDate" date, CONSTRAINT "REL_a903f7ad066bfb6c11babc1a4a" UNIQUE ("zoneOfficerId"), CONSTRAINT "PK_e83b1e4aea6a7b1a53d76896e1a" PRIMARY KEY ("profileId"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "zone_officer" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, "email" character varying NOT NULL, "password" character varying, "nid" character varying NOT NULL, "nidImage" character varying, CONSTRAINT "UQ_764d73cad03bc7c7ec31f7bfe42" UNIQUE ("email"), CONSTRAINT "PK_f5548322eae7df8fd6343b96438" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "admin_profile" ("id" SERIAL NOT NULL, "address" character varying, "department" character varying, "adminId" integer, CONSTRAINT "REL_9c8eda703e2adb55e7ea71321d" UNIQUE ("adminId"), CONSTRAINT "PK_bc784ca31eb1821ba53980ca23d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "admin_zone_officer" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, "zone" character varying NOT NULL, "adminId" integer, CONSTRAINT "PK_2e577cb24aa6ddd1aecb2ed6f37" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "admin" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, "email" character varying NOT NULL, "password" character varying NOT NULL, "gender" character varying NOT NULL, "phone_number" character varying NOT NULL, "filename" character varying, CONSTRAINT "UQ_de87485f6489f5d0995f5841952" UNIQUE ("email"), CONSTRAINT "PK_e032310bcef831fb83101899b10" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "feedback" ("feedbackId" SERIAL NOT NULL, "rating" integer NOT NULL, "comment" text, "citizenId" integer, "complaintId" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "REL_8b20a8964b8357615a38ac6c16" UNIQUE ("complaintId"), CONSTRAINT "PK_3b500d42f7115ffdbfd1190b2e0" PRIMARY KEY ("feedbackId"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "complaint_upvote" ("id" SERIAL NOT NULL, "complaintId" integer NOT NULL, "citizenId" integer NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_059bbc1d44ce1bf57a979090bc5" UNIQUE ("complaintId", "citizenId"), CONSTRAINT "PK_60585bb45b858c45488e43bb4f2" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "citizen_complaint" ("complaintId" SERIAL NOT NULL, "corporation" character varying NOT NULL, "zone" character varying NOT NULL, "ward" character varying NOT NULL, "title" character varying NOT NULL, "description" text NOT NULL, "imageUrl" character varying, "status" character varying NOT NULL DEFAULT 'Pending', "latitude" double precision, "longitude" double precision, "priority" character varying NOT NULL DEFAULT 'Medium', "dueDate" date, "resolvedAt" TIMESTAMP WITH TIME ZONE, "citizenId" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_ee3af4e43be0b9a61fc18771af2" PRIMARY KEY ("complaintId"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "citizen" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, "email" character varying NOT NULL, "password" character varying, "phone" character varying, "nid" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_1366af4c18e22dffff92a9b1514" UNIQUE ("email"), CONSTRAINT "PK_0e19d9fdbdd0d185ce72fe62a04" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "repair_photo" ("photoId" SERIAL NOT NULL, "assignmentId" integer NOT NULL, "imageUrl" character varying NOT NULL, "caption" text, "uploadedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_60e03eb69ad29a85348fbca521f" PRIMARY KEY ("photoId"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "engineer_comment" ("commentId" SERIAL NOT NULL, "assignmentId" integer NOT NULL, "comment" text NOT NULL, "engineerId" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_76233972423844db0725aee2f59" PRIMARY KEY ("commentId"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "engineer_assignment" ("assignmentId" SERIAL NOT NULL, "engineerId" integer NOT NULL, "complaintId" integer, "status" character varying NOT NULL DEFAULT 'Assigned', "notes" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_037a594d5b1aa09a0dafda6b0b1" PRIMARY KEY ("assignmentId"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "field_engineer" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, "email" character varying NOT NULL, "password" character varying, "phone" character varying, "specialization" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_1a3d46d69f89e534a7f03a3b9ff" UNIQUE ("email"), CONSTRAINT "PK_0879634e4728ba88bbc2d48710e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "notification" ("id" SERIAL NOT NULL, "recipientRole" character varying NOT NULL, "recipientId" integer NOT NULL, "title" character varying NOT NULL, "message" text NOT NULL, "link" character varying, "read" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_705b6c7cdf9b2c2ff7ac7872cb7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_68a87a9d27a4bb1c2d204afcd1" ON "notification" ("recipientRole", "recipientId", "read") `,
    );
    await queryRunner.query(
      `CREATE TABLE "complaint_event" ("id" SERIAL NOT NULL, "complaintId" integer NOT NULL, "type" character varying NOT NULL, "message" text NOT NULL, "actorRole" character varying, "actorName" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_f4117f03e71804f6f1dab349a36" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7f865d2b497aa28897b247d8e8" ON "complaint_event" ("complaintId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "complaint" ADD CONSTRAINT "FK_0048f2328f38987ededb93b5ebe" FOREIGN KEY ("zoneOfficerId") REFERENCES "zone_officer"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "officer_profile" ADD CONSTRAINT "FK_a903f7ad066bfb6c11babc1a4a6" FOREIGN KEY ("zoneOfficerId") REFERENCES "zone_officer"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "admin_profile" ADD CONSTRAINT "FK_9c8eda703e2adb55e7ea71321d4" FOREIGN KEY ("adminId") REFERENCES "admin"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "admin_zone_officer" ADD CONSTRAINT "FK_c13a3a26e60fd67b9c5781a9cd6" FOREIGN KEY ("adminId") REFERENCES "admin"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "feedback" ADD CONSTRAINT "FK_5bdcd147d5059e6fa0db07a34f8" FOREIGN KEY ("citizenId") REFERENCES "citizen"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "feedback" ADD CONSTRAINT "FK_8b20a8964b8357615a38ac6c163" FOREIGN KEY ("complaintId") REFERENCES "citizen_complaint"("complaintId") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "complaint_upvote" ADD CONSTRAINT "FK_fbd86a2df2de56f2b713f33061f" FOREIGN KEY ("complaintId") REFERENCES "citizen_complaint"("complaintId") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "citizen_complaint" ADD CONSTRAINT "FK_8195254c91d7b68393baa32fabf" FOREIGN KEY ("citizenId") REFERENCES "citizen"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "repair_photo" ADD CONSTRAINT "FK_922580edea0f32192d4ed3aee84" FOREIGN KEY ("assignmentId") REFERENCES "engineer_assignment"("assignmentId") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "engineer_comment" ADD CONSTRAINT "FK_254f7778c71fa962a13f7a41c1f" FOREIGN KEY ("assignmentId") REFERENCES "engineer_assignment"("assignmentId") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "engineer_comment" ADD CONSTRAINT "FK_08f1ab14fb655c4747489493fa1" FOREIGN KEY ("engineerId") REFERENCES "field_engineer"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "engineer_assignment" ADD CONSTRAINT "FK_02047983047af732e28928722b2" FOREIGN KEY ("engineerId") REFERENCES "field_engineer"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "engineer_assignment" ADD CONSTRAINT "FK_39092dfc7494feed2b811cad728" FOREIGN KEY ("complaintId") REFERENCES "citizen_complaint"("complaintId") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "engineer_assignment" DROP CONSTRAINT "FK_39092dfc7494feed2b811cad728"`,
    );
    await queryRunner.query(
      `ALTER TABLE "engineer_assignment" DROP CONSTRAINT "FK_02047983047af732e28928722b2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "engineer_comment" DROP CONSTRAINT "FK_08f1ab14fb655c4747489493fa1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "engineer_comment" DROP CONSTRAINT "FK_254f7778c71fa962a13f7a41c1f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "repair_photo" DROP CONSTRAINT "FK_922580edea0f32192d4ed3aee84"`,
    );
    await queryRunner.query(
      `ALTER TABLE "citizen_complaint" DROP CONSTRAINT "FK_8195254c91d7b68393baa32fabf"`,
    );
    await queryRunner.query(
      `ALTER TABLE "complaint_upvote" DROP CONSTRAINT "FK_fbd86a2df2de56f2b713f33061f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "feedback" DROP CONSTRAINT "FK_8b20a8964b8357615a38ac6c163"`,
    );
    await queryRunner.query(
      `ALTER TABLE "feedback" DROP CONSTRAINT "FK_5bdcd147d5059e6fa0db07a34f8"`,
    );
    await queryRunner.query(
      `ALTER TABLE "admin_zone_officer" DROP CONSTRAINT "FK_c13a3a26e60fd67b9c5781a9cd6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "admin_profile" DROP CONSTRAINT "FK_9c8eda703e2adb55e7ea71321d4"`,
    );
    await queryRunner.query(
      `ALTER TABLE "officer_profile" DROP CONSTRAINT "FK_a903f7ad066bfb6c11babc1a4a6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "complaint" DROP CONSTRAINT "FK_0048f2328f38987ededb93b5ebe"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_7f865d2b497aa28897b247d8e8"`,
    );
    await queryRunner.query(`DROP TABLE "complaint_event"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_68a87a9d27a4bb1c2d204afcd1"`,
    );
    await queryRunner.query(`DROP TABLE "notification"`);
    await queryRunner.query(`DROP TABLE "field_engineer"`);
    await queryRunner.query(`DROP TABLE "engineer_assignment"`);
    await queryRunner.query(`DROP TABLE "engineer_comment"`);
    await queryRunner.query(`DROP TABLE "repair_photo"`);
    await queryRunner.query(`DROP TABLE "citizen"`);
    await queryRunner.query(`DROP TABLE "citizen_complaint"`);
    await queryRunner.query(`DROP TABLE "complaint_upvote"`);
    await queryRunner.query(`DROP TABLE "feedback"`);
    await queryRunner.query(`DROP TABLE "admin"`);
    await queryRunner.query(`DROP TABLE "admin_zone_officer"`);
    await queryRunner.query(`DROP TABLE "admin_profile"`);
    await queryRunner.query(`DROP TABLE "zone_officer"`);
    await queryRunner.query(`DROP TABLE "officer_profile"`);
    await queryRunner.query(`DROP TABLE "complaint"`);
  }
}

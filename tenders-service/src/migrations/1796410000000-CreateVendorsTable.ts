import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateVendorsTable1796410000000 implements MigrationInterface {
	name = 'CreateVendorsTable1796410000000';

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(
			`CREATE TYPE "public"."vendors_vendor_type_enum" AS ENUM('INDIVIDUAL', 'COMPANY')`,
		);
		await queryRunner.query(
			`CREATE TYPE "public"."vendors_status_enum" AS ENUM('pending', 'approved', 'rejected')`,
		);
		await queryRunner.query(
			`CREATE TABLE "vendors" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "user_id" uuid NOT NULL, "vendor_type" "public"."vendors_vendor_type_enum" NOT NULL DEFAULT 'INDIVIDUAL', "full_name" character varying(120), "legal_company_name" character varying(120), "tax_identification_number" character varying(10) NOT NULL, "email" character varying(255) NOT NULL, "phone_number" character varying(20) NOT NULL, "status" "public"."vendors_status_enum" NOT NULL DEFAULT 'pending', "submitted_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_vendors_id" PRIMARY KEY ("id"), CONSTRAINT "UQ_vendors_email" UNIQUE ("email"), CONSTRAINT "FK_vendors_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE)`,
		);
		await queryRunner.query(
			`CREATE INDEX "IDX_vendors_user_id" ON "vendors" ("user_id")`,
		);
		await queryRunner.query(
			`CREATE INDEX "IDX_vendors_status" ON "vendors" ("status")`,
		);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`DROP INDEX IF EXISTS "IDX_vendors_status"`);
		await queryRunner.query(`DROP INDEX IF EXISTS "IDX_vendors_user_id"`);
		await queryRunner.query(`DROP TABLE "vendors"`);
		await queryRunner.query(`DROP TYPE "public"."vendors_status_enum"`);
		await queryRunner.query(`DROP TYPE "public"."vendors_vendor_type_enum"`);
	}
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class BaselineProcureXSchema1796202951067 implements MigrationInterface {
	name = 'BaselineProcureXSchema1796202951067';

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(
			`CREATE TYPE "public"."outbox_events_status_enum" AS ENUM('PENDING', 'PUBLISHED', 'FAILED')`,
		);
		await queryRunner.query(
			`CREATE TABLE "outbox_events" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "aggregate_type" character varying(128) NOT NULL, "aggregate_id" uuid NOT NULL, "event_type" character varying(128) NOT NULL, "payload" jsonb NOT NULL, "status" "public"."outbox_events_status_enum" NOT NULL DEFAULT 'PENDING', "retry_count" integer NOT NULL DEFAULT '0', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_6689a16c00d09b8089f6237f1d2" PRIMARY KEY ("id"))`,
		);
		await queryRunner.query(
			`CREATE INDEX "IDX_733fafe6b0ec20ec7c93fdbbca" ON "outbox_events"  ("status") `,
		);
		await queryRunner.query(
			`CREATE TYPE "public"."tenders_status_enum" AS ENUM('DRAFT', 'PUBLISHED', 'CLOSED', 'TECH_OPENED', 'FIN_OPENED', 'AWARDED', 'CANCELLED')`,
		);
		await queryRunner.query(
			`CREATE TABLE "tenders" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "title" character varying(255) NOT NULL, "reference_number" character varying(255) NOT NULL, "estimated_budget" numeric(18,4) NOT NULL, "status" "public"."tenders_status_enum" NOT NULL DEFAULT 'DRAFT', "closing_at" TIMESTAMP WITH TIME ZONE NOT NULL, "procurement_officer_id" uuid NOT NULL, "version" integer NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_13fdd4229818a97b5102199463b" PRIMARY KEY ("id"))`,
		);
		await queryRunner.query(
			`CREATE UNIQUE INDEX "idx_tenders_ref_number" ON "tenders"  ("reference_number") `,
		);
		await queryRunner.query(
			`CREATE TYPE "public"."bids_status_enum" AS ENUM('SEALED', 'TECH_QUALIFIED', 'TECH_DISQUALIFIED', 'FINANCIAL_QUALIFIED', 'FINANCIAL_DISQUALIFIED', 'AWARDED')`,
		);
		await queryRunner.query(
			`CREATE TABLE "bids" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tender_id" uuid NOT NULL, "supplier_id" uuid NOT NULL, "status" "public"."bids_status_enum" NOT NULL DEFAULT 'SEALED', "technical_score" numeric(5,2), "submission_hash" character varying(64) NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "uq_tender_supploer" UNIQUE ("tender_id", "supplier_id"), CONSTRAINT "PK_7950d066d322aab3a488ac39fe5" PRIMARY KEY ("id"))`,
		);
		await queryRunner.query(
			`CREATE INDEX "idx_bids_supplier" ON "bids"  ("supplier_id") `,
		);
		await queryRunner.query(
			`CREATE TABLE "technical_envelopes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "bid_id" uuid NOT NULL, "s3_document_key" character varying(512) NOT NULL, "sha256_checksum" character varying(64) NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_7343ef4631caf9f3c39bb30c10b" PRIMARY KEY ("id"))`,
		);
		await queryRunner.query(
			`CREATE UNIQUE INDEX "IDX_f89ce309bd32bc219aa9cdb306" ON "technical_envelopes"  ("bid_id") `,
		);
		await queryRunner.query(
			`CREATE TABLE "financial_envelopes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "bid_id" uuid NOT NULL, "encrypted_payload" character varying(512) NOT NULL, "is_decrypted" boolean NOT NULL DEFAULT false, "decrypted_amount" numeric(18,2), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_86d64a76369f8b49540c90aca1c" PRIMARY KEY ("id"))`,
		);
		await queryRunner.query(
			`CREATE UNIQUE INDEX "IDX_2cab4866dd65714f93168f6731" ON "financial_envelopes"  ("bid_id") `,
		);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(
			`DROP INDEX "public"."IDX_2cab4866dd65714f93168f6731"`,
		);
		await queryRunner.query(`DROP TABLE "financial_envelopes"`);
		await queryRunner.query(
			`DROP INDEX "public"."IDX_f89ce309bd32bc219aa9cdb306"`,
		);
		await queryRunner.query(`DROP TABLE "technical_envelopes"`);
		await queryRunner.query(`DROP INDEX "public"."idx_bids_supplier"`);
		await queryRunner.query(`DROP TABLE "bids"`);
		await queryRunner.query(`DROP TYPE "public"."bids_status_enum"`);
		await queryRunner.query(`DROP INDEX "public"."idx_tenders_ref_number"`);
		await queryRunner.query(`DROP TABLE "tenders"`);
		await queryRunner.query(`DROP TYPE "public"."tenders_status_enum"`);
		await queryRunner.query(
			`DROP INDEX "public"."IDX_733fafe6b0ec20ec7c93fdbbca"`,
		);
		await queryRunner.query(`DROP TABLE "outbox_events"`);
		await queryRunner.query(
			`DROP TYPE "public"."outbox_events_status_enum"`,
		);
	}
}

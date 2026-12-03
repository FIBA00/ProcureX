import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateInvoicesTable1796250000000 implements MigrationInterface {
	name = 'CreateInvoicesTable1796250000000';

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(
			'CREATE EXTENSION IF NOT EXISTS "uuid-ossp";',
		);
		await queryRunner.query(`
			CREATE TABLE "invoices" (
				"id" uuid NOT NULL DEFAULT uuid_generate_v4(),
				"tender_id" uuid NOT NULL,
				"amount" numeric(18, 4) NOT NULL,
				"status" character varying(50) NOT NULL,
				"paid_at" TIMESTAMP WITH TIME ZONE,
				"created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
				CONSTRAINT "PK_invoices_id" PRIMARY KEY ("id")
			)
		`);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query('DROP TABLE "invoices";');
	}
}

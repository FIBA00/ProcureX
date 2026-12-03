import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTenderAnalyticsView1796216449980 implements MigrationInterface {
	name = 'CreateTenderAnalyticsView1796216449980';

	public async up(queryRunner: QueryRunner): Promise<void> {
		// 1. create the materialized view flattening tenders and bids
		await queryRunner.query(
			`CREATE MATERIALIZED VIEW tender_analytics_mv AS SELECT t.id AS "tender_id", t.title AS "tender_title", t.reference_number AS "reference_number", t.estimated_budget AS "estimated_budget", t.status AS "tender_status", t.closing_at AS "closing_at", COUNT(b.id)::int AS "total_bids", t.created_at AS "created_at" FROM tenders t LEFT JOIN bids b ON t.id = b.tender_id GROUP BY t.id, t.title, t.reference_number, t.estimated_budget, t.status, t.closing_at, t.created_at; `,
		);

		// 2. MANDATORY: Unique index required for REFRESH MATERIALIZED VIEW CONCURRENTLY
		await queryRunner.query(
			`CREATE UNIQUE INDEX idx_mv_tender_analytics_id ON tender_analytics_mv ("tender_id");`,
		);

		// 3. Performance filter index
		await queryRunner.query(
			`CREATE INDEX idx_mv_tender_analytics_status ON tender_analytics_mv ("tender_status");`,
		);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(
			`DROP INDEX IF EXISTS idx_mv_tender_analytics_status`,
		);
		await queryRunner.query(
			`DROP INDEX IF EXISTS idx_mv_tender_analytics_id`,
		);
		await queryRunner.query(
			`DROP MATERIALIZED VIEW IF EXISTS tender_analytics_mv`,
		);
	}
}

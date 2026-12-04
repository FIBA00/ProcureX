import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddBidTenderForeignKey1796242915643 implements MigrationInterface {
	name = 'AddBidTenderForeignKey1796242915643';

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE "bids"
			ADD CONSTRAINT "FK_1f250a433256278f189ef43c8f1"
			FOREIGN KEY ("tender_id") REFERENCES "tenders"("id")
			ON DELETE NO ACTION ON UPDATE NO ACTION
		`);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE "bids"
			DROP CONSTRAINT "FK_1f250a433256278f189ef43c8f1"
		`);
	}
}

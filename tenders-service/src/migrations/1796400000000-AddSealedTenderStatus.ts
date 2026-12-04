import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSealedTenderStatus1796400000000 implements MigrationInterface {
	name = 'AddSealedTenderStatus1796400000000';

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(
			`ALTER TYPE "public"."tenders_status_enum" ADD VALUE 'SEALED'`,
		);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		// PostgreSQL does not support removing enum values without recreating the type.
		// To fully reverse, you'd need to recreate the type and re-cast the column.
		await queryRunner.query(
			`UPDATE tenders SET status = 'PUBLISHED' WHERE status = 'SEALED'`,
		);
	}
}

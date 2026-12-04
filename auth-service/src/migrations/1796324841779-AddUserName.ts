import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserName1796324841779 implements MigrationInterface {
	name = 'AddUserName1796324841779';

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(
			`ALTER TABLE "users" ADD "name" character varying(255) NOT NULL DEFAULT ''`,
		);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "name"`);
	}
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class SetupPostGresFdw1796221803322 implements MigrationInterface {
	name = 'SetupPostGresFdw1796221803322';

	public async up(queryRunner: QueryRunner): Promise<void> {
		// 1. Enable FDW Extension
		await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS postgres_fdw;`);

		// 2. Define foreign server pointing to billing_db(container name in Docker)
		// In Docker compse, the conteiner host is "billing-db" on internal port 5432
		const remoteHost = process.env.BILLING_DB_HOST || 'billing-db';
		const remotePort = process.env.BILLING_DB_PORT || 5432;
		const remoteDb = process.env.BILLING_DB_NAME || 'billing_db';

		await queryRunner.query(
			`CREATE SERVER IF NOT EXISTS billing_remote_server FOREIGN DATA WRAPPER postgres_fdw OPTIONS (host '${remoteHost}', port '${remotePort}', dbname '${remoteDb}', fetch_size '200', use_remote_estimate 'true');`,
		);

		// 3. User mapping for authentication credentials
		const remoteUser = process.env.BILLING_DB_USER || 'billing_user';
		const remotePassword =
			process.env.BILLING_DB_PASSWORD || 'billing_password';

		await queryRunner.query(
			`CREATE USER MAPPING IF NOT EXISTS FOR CURRENT_USER SERVER billing_remote_server OPTIONS (user '${remoteUser}', password '${remotePassword}');`,
		);

		// 4. Create Foreign Table proxying remote 'invoices' Table
		await queryRunner.query(
			`CREATE FOREIGN TABLE IF NOT EXISTS foreign_invoices ( id uuid NOT NULL, tender_id uuid NOT NULL, amount numeric(18,  4) NOT NULL, status varchar(50) NOT NULL, paid_at timestamptz, created_at timestamptz NOT NULL) SERVER billing_remote_server OPTIONS (schema_name 'public', table_name 'invoices'); `,
		);
		// 5. Gather statistics for query pushdown optimizer
		await queryRunner.query('ANALYZE foreign_invoices;');
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(
			'DROP FOREIGN TABLE IF EXISTS foreign_invoices;',
		);
		await queryRunner.query(
			'DROP USER MAPPING IF EXISTS FOR CURRENT_USER SERVER billing_remote_server;',
		);
		await queryRunner.query('DROP SERVER IF EXISTS billing_remote_server;');
		await queryRunner.query('DROP EXTENSION IF EXISTS postgres_fdw;');
	}
}

import { config } from 'dotenv';
import { resolve } from 'node:path';
import { DataSource } from 'typeorm';

config({ path: resolve(process.cwd(), '.env') });

export const BillingDataSource = new DataSource({
	type: 'postgres',
	host: process.env.BILLING_DB_MIGRATION_HOST ?? 'localhost',
	port: Number(process.env.BILLING_DB_MIGRATION_PORT ?? 5433),
	username: process.env.BILLING_DB_USER ?? 'postgres',
	password: process.env.BILLING_DB_PASSWORD ?? 'securepassword',
	database: process.env.BILLING_DB_NAME ?? 'billing_db',
	migrations: ['apps/billing-service/src/migrations/*.ts'],
	synchronize: false,
});

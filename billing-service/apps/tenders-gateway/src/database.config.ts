import { resolve } from 'node:path';

import { config } from 'dotenv';
import type { DataSourceOptions } from 'typeorm';

config({ path: resolve(process.cwd(), '.env') });

export const tendersDatabaseOptions = {
	type: 'postgres',
	host: process.env.TENDERS_DB_HOST ?? 'localhost',
	port: Number(process.env.TENDERS_DB_PORT ?? 5432),
	username: process.env.TENDERS_DB_USER ?? 'postgres',
	password: process.env.TENDERS_DB_PASSWORD ?? 'postgres',
	database: process.env.TENDERS_DB_NAME ?? 'tenders_db',
	synchronize: false,
} satisfies DataSourceOptions;

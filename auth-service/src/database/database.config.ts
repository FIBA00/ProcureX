import { resolve } from 'node:path';

import { config } from 'dotenv';
import type { DataSourceOptions } from 'typeorm';

config({ path: resolve(process.cwd(), '.env') });

export const authDatabaseOptions = {
	type: 'postgres',
	host: process.env.AUTH_DB_HOST ?? 'localhost',
	port: Number(process.env.AUTH_DB_PORT ?? 5432),
	username: process.env.AUTH_DB_USER ?? 'postgres',
	password: process.env.AUTH_DB_PASSWORD ?? 'postgres',
	database: process.env.AUTH_DB_NAME ?? 'procurex_tenders_db',
	synchronize: false,
} satisfies DataSourceOptions;

import { DataSource } from 'typeorm';

import { tendersDatabaseOptions } from './database.config.js';

export const TendersDataSource = new DataSource({
	...tendersDatabaseOptions,
	entities: ['apps/tenders-gateway/src/**/*.entity.ts'],
	migrations: ['apps/tenders-gateway/src/migrations/*.ts'],
	// logging: true,
});

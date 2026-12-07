import { DataSource } from 'typeorm';

import { tendersDatabaseOptions } from './database.config.js';

export const TendersDataSource = new DataSource({
	...tendersDatabaseOptions,
	entities: ['src/**/*.entity.ts'],
	migrations: ['src/migrations/*.ts'],
	// logging: true,
});

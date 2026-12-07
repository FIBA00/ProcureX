import { DataSource } from 'typeorm';

import { authDatabaseOptions } from './database.config.js';

export const AuthDataSource = new DataSource({
	...authDatabaseOptions,
	entities: ['src/**/*.entity.ts'],
	migrations: ['src/migrations/*.ts'],
});

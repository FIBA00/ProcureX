import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthModule } from './auth/auth.module.js';
import { authDatabaseOptions } from './database/database.config.js';

@Module({
	imports: [
		ConfigModule.forRoot({ isGlobal: true }),
		TypeOrmModule.forRoot({
			...authDatabaseOptions,
			autoLoadEntities: true,
		}),
		AuthModule,
	],
})
export class AppModule {}

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthModule } from './auth/auth.module.js';
import { tendersDatabaseOptions } from './database.config.js';

@Module({
	imports: [
		ConfigModule.forRoot({ isGlobal: true }),
		TypeOrmModule.forRoot({
			...tendersDatabaseOptions,
			autoLoadEntities: true,
		}),
		AuthModule,
	],
})
export class AuthServiceModule {}

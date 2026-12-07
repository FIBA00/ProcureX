import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import type { JwtModuleOptions } from '@nestjs/jwt';
import type { StringValue } from 'ms';

import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthenticationService } from './application/authentication.service.js';
import { SessionService } from './application/session.service.js';
import { TokenService } from './application/token.service.js';
import { UserAccountService } from './application/user-account.service.js';
import { User } from './entities/user.entity.js';
import { AuthController } from './auth.controller.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { JwtStrategy } from './strategies/jwt.strategy.js';

@Module({
	imports: [
		TypeOrmModule.forFeature([User]),
		PassportModule,
		JwtModule.registerAsync({
			inject: [ConfigService],
			useFactory: (config: ConfigService): JwtModuleOptions => {
				const expiresIn = (config.get<string>('JWT_EXPIRES_IN') ??
					'15m') as StringValue;

				return {
					secret: config.getOrThrow<string>('JWT_SECRET'),
					signOptions: {
						expiresIn,
					},
				};
			},
		}),
	],
	controllers: [AuthController],
	providers: [
		AuthenticationService,
		SessionService,
		TokenService,
		UserAccountService,
		JwtStrategy,
		JwtAuthGuard,
	],
})
export class AuthModule {}

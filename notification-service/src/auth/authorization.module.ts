import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';

import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { JwtStrategy } from './strategies/jwt.strategy.js';

@Module({
	imports: [
		PassportModule,
	],
	providers: [JwtStrategy, JwtAuthGuard],
	exports: [JwtAuthGuard],
})
export class AuthorizationModule {}

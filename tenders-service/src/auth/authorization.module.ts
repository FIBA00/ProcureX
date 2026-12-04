import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';

import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { RolesGuard } from './guards/roles.guard.js';
import { JwtStrategy } from './strategies/jwt.strategy.js';

@Module({
	imports: [
		PassportModule,
	],
	providers: [JwtStrategy, JwtAuthGuard, RolesGuard],
	exports: [JwtAuthGuard, RolesGuard],
})
export class AuthorizationModule {}

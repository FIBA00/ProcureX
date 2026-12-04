// apps/tenders-gateway/src/auth/strategies/jwt.strategy.ts
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import type { JwtPayload } from '../auth.types.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
	constructor(config: ConfigService) {
		super({
			jwtFromRequest: ExtractJwt.fromExtractors([
				ExtractJwt.fromAuthHeaderAsBearerToken(),
				(request) => request?.cookies?.access_token ?? null,
			]),
			ignoreExpiration: false,
			secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
		});
	}

	async validate(payload: JwtPayload): Promise<JwtPayload> {
		if (!payload || !payload.role) {
			throw new UnauthorizedException(
				'Malformed or invalid token payload',
			);
		}
		return payload;
	}
}

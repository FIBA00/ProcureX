import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import type { JwtPayload } from '../auth.types.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
	constructor() {
		super({
			jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
			ignoreExpiration: false,
			secretOrKey: process.env.JWT_SECRET ?? 'procure-x-secret-key-2026',
		});
	}

	async validate(payload: JwtPayload): Promise<JwtPayload> {
		if (!payload || !payload.role) {
			throw new UnauthorizedException(
				'Malformed or Invalid token payload',
			);
		}
		return payload;
	}
}

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import type { JwtPayload } from '../auth.types.js';
import { UserRole } from '../enums/user-roles.enum.js';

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
		if (
			!payload ||
			typeof payload.sub !== 'string' ||
			payload.sub.length === 0 ||
			payload.tokenType !== 'access' ||
			!Object.values(UserRole).includes(payload.role)
		) {
			throw new UnauthorizedException(
				'Malformed or invalid token payload',
			);
		}
		return payload;
	}
}

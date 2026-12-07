import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { StringValue } from 'ms';

import type { JwtPayload } from '../auth.types.js';
import type { UserRole } from '../enums/user-roles.enum.js';

interface TokenSubject {
	id: string;
	role: UserRole;
}

@Injectable()
export class TokenService {
	constructor(
		private readonly jwt: JwtService,
		private readonly config: ConfigService,
	) {}

	issueAccessToken(user: TokenSubject): Promise<string> {
		const payload: JwtPayload = {
			sub: user.id,
			role: user.role,
			tokenType: 'access',
		};
		return this.jwt.signAsync(payload);
	}

	issueRefreshToken(user: TokenSubject): Promise<string> {
		const refreshTokenExpiresIn = this.config.get<string>(
			'REFRESH_TOKEN_EXPIRES_IN',
			'7d',
		);
		const payload: JwtPayload = {
			sub: user.id,
			role: user.role,
			tokenType: 'refresh',
		};

		return this.jwt.signAsync(payload, {
			secret: this.refreshTokenSecret,
			expiresIn: refreshTokenExpiresIn as StringValue,
		});
	}

	verifyRefreshToken(token: string): Promise<JwtPayload> {
		return this.jwt.verifyAsync<JwtPayload>(token, {
			secret: this.refreshTokenSecret,
		});
	}

	get refreshTokenExpiresIn(): string {
		return this.config.get<string>('REFRESH_TOKEN_EXPIRES_IN', '7d');
	}

	private get refreshTokenSecret(): string {
		return (
			this.config.get<string>('REFRESH_TOKEN_SECRET') ??
			this.config.getOrThrow<string>('JWT_SECRET')
		);
	}
}

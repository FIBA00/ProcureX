import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import ms, { type StringValue } from 'ms';
import { Repository } from 'typeorm/repository/Repository.js';

import type { AuthResult, JwtPayload, TokenPair } from '../auth.types.js';
import { User } from '../entities/user.entity.js';
import { toAuthResult } from './auth-result.js';
import { TokenService } from './token.service.js';

@Injectable()
export class SessionService {
	constructor(
		@InjectRepository(User) private readonly users: Repository<User>,
		private readonly tokens: TokenService,
	) {}

	async issueForUser(user: User): Promise<TokenPair> {
		const [accessToken, refreshToken] = await Promise.all([
			this.tokens.issueAccessToken(user),
			this.tokens.issueRefreshToken(user),
		]);

		user.refreshTokenHash = await bcrypt.hash(refreshToken, 10);
		const refreshTokenLifetime = ms(
			this.tokens.refreshTokenExpiresIn as StringValue,
		);
		if (refreshTokenLifetime === undefined) {
			throw new Error('Invalid REFRESH_TOKEN_EXPIRES_IN configuration');
		}

		user.refreshTokenExpiresAt = new Date(
			Date.now() + refreshTokenLifetime,
		);
		await this.users.save(user);

		return { accessToken, refreshToken };
	}

	async refresh(refreshToken: string | undefined): Promise<AuthResult> {
		if (!refreshToken) {
			throw new UnauthorizedException({
				code: 'REFRESH_TOKEN_REQUIRED',
				message: 'Please sign in again',
			});
		}

		let payload: JwtPayload;
		try {
			payload = await this.tokens.verifyRefreshToken(refreshToken);
		} catch {
			throw new UnauthorizedException({
				code: 'INVALID_REFRESH_TOKEN',
				message: 'Please sign in again',
			});
		}

		if (payload.tokenType !== 'refresh' || !payload.sub) {
			throw new UnauthorizedException({
				code: 'INVALID_REFRESH_TOKEN',
				message: 'Please sign in again',
			});
		}

		const user = await this.users
			.createQueryBuilder('user')
			.addSelect(['user.refreshTokenHash', 'user.refreshTokenExpiresAt'])
			.where('user.id = :id', { id: payload.sub })
			.getOne();

		if (
			!user ||
			!user.refreshTokenHash ||
			!user.refreshTokenExpiresAt ||
			user.refreshTokenExpiresAt.getTime() <= Date.now()
		) {
			throw new UnauthorizedException({
				code: 'INVALID_REFRESH_TOKEN',
				message: 'Please sign in again',
			});
		}

		const matches = await bcrypt.compare(
			refreshToken,
			user.refreshTokenHash,
		);
		if (!matches) {
			throw new UnauthorizedException({
				code: 'INVALID_REFRESH_TOKEN',
				message: 'Please sign in again',
			});
		}

		return toAuthResult(user, await this.issueForUser(user));
	}

	async logout(refreshToken: string | undefined): Promise<void> {
		if (!refreshToken) {
			return;
		}

		let payload: JwtPayload;
		try {
			payload = await this.tokens.verifyRefreshToken(refreshToken);
		} catch {
			return;
		}

		if (payload.tokenType !== 'refresh') {
			return;
		}

		await this.users.update(payload.sub, {
			refreshTokenHash: null,
			refreshTokenExpiresAt: null,
		});
	}
}

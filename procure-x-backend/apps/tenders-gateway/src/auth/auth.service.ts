import {
	Injectable,
	NotFoundException,
	UnauthorizedException,
} from '@nestjs/common';
import { Repository } from 'typeorm/repository/Repository.js';
import { InjectRepository } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import ms, { type StringValue } from 'ms';
import * as bcrypt from 'bcryptjs';

// ! internal imports
import { SignUpDto } from './dto/signup.dto.js';
import { UpdateAuthDto } from './dto/update-auth.dto.js';
import { User } from './entities/user.entity.js';
import { UserRole } from './enums/user-roles.enum.js';
// import { Vendor } from '../vendor/entities/vendor.entity.js';
import type { JwtPayload } from './auth.types.js';
import { QueryFailedError } from 'typeorm/error/index.js';

@Injectable()
export class AuthService {
	constructor(
		@InjectRepository(User) private readonly users: Repository<User>,
		// @InjectRepository(Vendor) private readonly vendors: Repository<Vendor>,
		private readonly jwt: JwtService,
		private readonly config: ConfigService,
	) {}

	private async issueTokens(user: User) {
		const payload: JwtPayload = {
			sub: user.id,
			role: user.role,
			tokenType: 'access',
		};
		const accessToken = await this.jwt.signAsync(payload);

		const refreshTokenExpiresIn =
			this.config.get<string>('REFRESH_TOKEN_EXPIRES_IN') ?? '7d';
		const refreshToken = await this.jwt.signAsync(
			{
				sub: user.id,
				role: user.role,
				tokenType: 'refresh',
			},
			{
				secret:
					this.config.get<string>('REFRESH_TOKEN_SECRET') ??
					this.config.getOrThrow<string>('JWT_SECRET'),
				expiresIn: refreshTokenExpiresIn as StringValue,
			},
		);

		user.refreshTokenHash = await bcrypt.hash(refreshToken, 10);
		const refreshTokenLifetime = ms(refreshTokenExpiresIn as StringValue);
		if (refreshTokenLifetime === undefined) {
			throw new Error('Invalid REFRESH_TOKEN_EXPIRES_IN configuration');
		}
		user.refreshTokenExpiresAt = new Date(Date.now() + refreshTokenLifetime);
		await this.users.save(user);

		return { accessToken, refreshToken };
	}

	/** @description Logs in a user with the given email and password.
	 * @param email The user's email.
	 * @param password The user's password.
	 * @returns A promise that resolves to the user's access token, user ID, and role.
	 */
	async login(email: string, password: string) {
		// addSelect pulls the passwordHash field from the database, which is normally excluded for security reasons, Parametrized so no SQL injection can occur
		const user = await this.users
			.createQueryBuilder('user')
			.addSelect('user.passwordHash')
			.where('user.email = :email', { email })
			.getOne();

		// Same error for "no such user" and  "wrong password" to avoid giving hints to attackers
		// industry tip: also run bcrypt.compare() against a dummy hash to make the timing of the response the same for both cases, to avoid timing attacks
		const ok =
			user !== null &&
			(await bcrypt.compare(password, user.passwordHash));
		if (!ok) {
			throw new UnauthorizedException({
				code: 'INVALID_CREDENTIALS',
				message: 'Email or password is incorrect',
			});
		}
		let tokens: Awaited<ReturnType<AuthService['issueTokens']>>;
		try {
			tokens = await this.issueTokens(user);
		} catch (error) {
			if (
				error instanceof QueryFailedError &&
				(error as QueryFailedError & { driverError?: { code?: string } })
					.driverError?.code === '23505'
			) {
				throw new UnauthorizedException({
					code: 'EMAIL_ALREADY_EXISTS',
					message: 'Email already exists',
				});
			}
			throw error;
		}
		return {
			...tokens,
			userId: user.id,
			email: user.email,
			name: user.name,
			role: user.role,
		};
	}

	async signup(dto: SignUpDto) {
		const existingUser = await this.users.findOne({
			where: { email: dto.email },
		});
		if (existingUser) {
			throw new UnauthorizedException({
				code: 'EMAIL_ALREADY_EXISTS',
				message: 'Email already exists',
			});
		}
		const passwordHash = await bcrypt.hash(dto.password, 10);
		const user = this.users.create({
			name: dto.name.trim(),
			email: dto.email,
			passwordHash,
			role: UserRole.Supplier, // default role for new users
		});

		// Persist first so the JWT payload gets the generated `id` as `sub`.
		// Signing before save produced a token with no subject.
		try {
			await this.users.save(user);
		} catch (error) {
			if (
				error instanceof QueryFailedError &&
				(error as QueryFailedError & { driverError?: { code?: string } })
					.driverError?.code === '23505'
			) {
				throw new UnauthorizedException({
					code: 'EMAIL_ALREADY_EXISTS',
					message: 'Email already exists',
				});
			}
			throw error; // rethrow other errors
		}

		const tokens = await this.issueTokens(user);
		return {
			...tokens,
			userId: user.id,
			email: user.email,
			name: user.name,
			role: user.role,
		};
	}

	async refresh(refreshToken: string | undefined) {
		if (!refreshToken) {
			throw new UnauthorizedException({
				code: 'REFRESH_TOKEN_REQUIRED',
				message: 'Please sign in again',
			});
		}

		let payload: JwtPayload;
		try {
			payload = await this.jwt.verifyAsync<JwtPayload>(refreshToken, {
				secret:
					this.config.get<string>('REFRESH_TOKEN_SECRET') ??
					this.config.getOrThrow<string>('JWT_SECRET'),
			});
		} catch {
			throw new UnauthorizedException({
				code: 'INVALID_REFRESH_TOKEN',
				message: 'Please sign in again',
			});
		}

		if (payload.tokenType !== 'refresh') {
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

		return {
			...(await this.issueTokens(user)),
			userId: user.id,
			email: user.email,
			name: user.name,
			role: user.role,
		};
	}

	/** @description Loads the authenticated user from the database. */
	async getProfile(id: string | undefined) {
		if (!id) {
			throw new UnauthorizedException({
				code: 'INVALID_TOKEN',
				message: 'Please sign in again',
			});
		}

		const user = await this.users.findOneBy({ id });
		if (!user) {
			throw new UnauthorizedException({
				code: 'USER_NOT_FOUND',
				message: 'Please sign in again',
			});
		}

		return {
			userId: user.id,
			email: user.email,
			name: user.name,
			role: user.role,
		};
	}

	async logout(refreshToken: string | undefined) {
		if (refreshToken) {
			try {
				const payload = await this.jwt.verifyAsync<JwtPayload>(
					refreshToken,
					{
						secret:
							this.config.get<string>('REFRESH_TOKEN_SECRET') ??
							this.config.getOrThrow<string>('JWT_SECRET'),
					},
				);
				await this.users.update(payload.sub, {
					refreshTokenHash: null,
					refreshTokenExpiresAt: null,
				});
			} catch {
				// Logout remains successful even if the refresh token is expired or invalid.
			}
		}
	}

	async updateProfile(id: string, updateAuthDto: UpdateAuthDto) {
		const user = await this.users.findOneBy({ id });
		if (!user) {
			throw new NotFoundException('User not found');
		}

		const updates = updateAuthDto as unknown as Record<string, unknown>;
		if (typeof updates.name === 'string' && updates.name.trim()) {
			user.name = updates.name.trim();
		}
		if (typeof updates.email === 'string' && updates.email.trim()) {
			user.email = updates.email.trim();
		}
		if (typeof updates.password === 'string' && updates.password.length > 0) {
			user.passwordHash = await bcrypt.hash(updates.password, 10);
		}

		try {
			await this.users.save(user);
		} catch (error) {
			if (
				error instanceof QueryFailedError &&
				(error as QueryFailedError & { driverError?: { code?: string } })
					.driverError?.code === '23505'
			) {
				throw new UnauthorizedException({
					code: 'EMAIL_ALREADY_EXISTS',
					message: 'Email already exists',
				});
			}
			throw error;
		}

		return {
			userId: user.id,
			email: user.email,
			name: user.name,
			role: user.role,
		};
	}

	async deleteAccount(id: string) {
		const user = await this.users.findOneBy({ id });
		if (!user) {
			throw new NotFoundException('User not found');
		}
		await this.users.remove(user);
		return { message: 'Account deleted successfully' };
	}
}

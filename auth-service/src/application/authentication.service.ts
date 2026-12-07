import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm/repository/Repository.js';

import type { AuthResult } from '../auth.types.js';
import { User } from '../entities/user.entity.js';
import { UserRole } from '../enums/user-roles.enum.js';
import { toAuthResult } from './auth-result.js';
import { isUniqueConstraintViolation } from './database-errors.js';
import { SessionService } from './session.service.js';

export interface SignUpInput {
	name: string;
	email: string;
	password: string;
}

@Injectable()
export class AuthenticationService {
	constructor(
		@InjectRepository(User) private readonly users: Repository<User>,
		private readonly sessions: SessionService,
	) {}

	async signup(input: SignUpInput): Promise<AuthResult> {
		const existingUser = await this.users.findOne({
			where: { email: input.email },
		});
		if (existingUser) {
			throw new UnauthorizedException({
				code: 'EMAIL_ALREADY_EXISTS',
				message: 'Email already exists',
			});
		}

		const user = this.users.create({
			name: input.name.trim(),
			email: input.email,
			passwordHash: await bcrypt.hash(input.password, 10),
			role: UserRole.Supplier,
		});

		try {
			await this.users.save(user);
		} catch (error) {
			if (isUniqueConstraintViolation(error)) {
				throw new UnauthorizedException({
					code: 'EMAIL_ALREADY_EXISTS',
					message: 'Email already exists',
				});
			}
			throw error;
		}

		return toAuthResult(user, await this.sessions.issueForUser(user));
	}

	async login(email: string, password: string): Promise<AuthResult> {
		const user = await this.users
			.createQueryBuilder('user')
			.addSelect('user.passwordHash')
			.where('user.email = :email', { email })
			.getOne();

		const validPassword =
			user !== null &&
			(await bcrypt.compare(password, user.passwordHash));
		if (!validPassword || !user) {
			throw new UnauthorizedException({
				code: 'INVALID_CREDENTIALS',
				message: 'Email or password is incorrect',
			});
		}

		return toAuthResult(user, await this.sessions.issueForUser(user));
	}
}

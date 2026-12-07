import {
	Injectable,
	NotFoundException,
	UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm/repository/Repository.js';

import { User } from '../entities/user.entity.js';
import { isUniqueConstraintViolation } from './database-errors.js';

export interface UpdateUserProfileInput {
	name?: string;
	email?: string;
	password?: string;
}

@Injectable()
export class UserAccountService {
	constructor(
		@InjectRepository(User) private readonly users: Repository<User>,
	) {}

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

		return this.toProfile(user);
	}

	async updateProfile(id: string, updates: UpdateUserProfileInput) {
		const user = await this.users.findOneBy({ id });
		if (!user) {
			throw new NotFoundException('User not found');
		}

		if (updates.name?.trim()) {
			user.name = updates.name.trim();
		}
		if (updates.email?.trim()) {
			user.email = updates.email.trim();
		}
		if (updates.password) {
			user.passwordHash = await bcrypt.hash(updates.password, 10);
		}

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

		return this.toProfile(user);
	}

	async deleteAccount(id: string) {
		const user = await this.users.findOneBy({ id });
		if (!user) {
			throw new NotFoundException('User not found');
		}

		await this.users.remove(user);
		return { message: 'Account deleted successfully' };
	}

	private toProfile(user: User) {
		return {
			userId: user.id,
			email: user.email,
			name: user.name,
			role: user.role,
		};
	}
}

import { UnauthorizedException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthenticationService } from './authentication.service.js';
import { UserRole } from '../enums/user-roles.enum.js';

vi.mock('bcryptjs', () => ({
	hash: vi.fn(async () => 'hashed-password'),
	compare: vi.fn(async () => true),
}));

describe('AuthService', () => {
	let service: AuthenticationService;
	let users: {
		findOne: ReturnType<typeof vi.fn>;
		create: ReturnType<typeof vi.fn>;
		save: ReturnType<typeof vi.fn>;
	};
	let sessions: {
		issueForUser: ReturnType<typeof vi.fn>;
	};

	beforeEach(() => {
		users = {
			findOne: vi.fn(async () => null),
			create: vi.fn((values) => ({ ...values })),
			// Mimic the database generating the primary key on insert.
			save: vi.fn(async (user: { id?: string }) => {
				user.id ??= 'generated-user-id';
				return user;
			}),
		};
		sessions = {
			issueForUser: vi.fn(async () => ({
				accessToken: 'signed-access-token',
				refreshToken: 'signed-refresh-token',
			})),
		};

		service = new AuthenticationService(
			users as never,
			sessions as never,
		);
	});

	it('signs the access token only after the new user has an id', async () => {
		const result = await service.signup({
			name: 'Abel Tesfaye',
			email: 'abel@perago.test',
			password: 'ChangeMe123!',
			confirmPassword: 'ChangeMe123!',
		});

		expect(result).toMatchObject({
			userId: 'generated-user-id',
			email: 'abel@perago.test',
			name: 'Abel Tesfaye',
			role: UserRole.Supplier,
		});
		// Regression: signing before save produced a JWT with no `sub`.
		expect(sessions.issueForUser).toHaveBeenCalledWith(
			expect.objectContaining({
				id: 'generated-user-id',
				role: UserRole.Supplier,
			}),
		);
		expect(users.save.mock.invocationCallOrder[0]).toBeLessThan(
			sessions.issueForUser.mock.invocationCallOrder[0],
		);
	});

	it('rejects a duplicate signup email', async () => {
		users.findOne.mockResolvedValueOnce({ id: 'existing' });

		await expect(
			service.signup({
				name: 'Abel Tesfaye',
				email: 'abel@perago.test',
				password: 'ChangeMe123!',
				confirmPassword: 'ChangeMe123!',
			}),
		).rejects.toMatchObject({ response: { code: 'EMAIL_ALREADY_EXISTS' } });
	});
});

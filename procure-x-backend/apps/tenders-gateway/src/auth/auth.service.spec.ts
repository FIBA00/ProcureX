import { UnauthorizedException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthService } from './auth.service.js';
import { UserRole } from './enums/user-roles.enum.js';

vi.mock('bcryptjs', () => ({
	hash: vi.fn(async () => 'hashed-password'),
	compare: vi.fn(async () => true),
}));

describe('AuthService', () => {
	let service: AuthService;
	let users: {
		findOne: ReturnType<typeof vi.fn>;
		findOneBy: ReturnType<typeof vi.fn>;
		create: ReturnType<typeof vi.fn>;
		save: ReturnType<typeof vi.fn>;
		update: ReturnType<typeof vi.fn>;
	};
	let jwt: { signAsync: ReturnType<typeof vi.fn> };
	let config: {
		get: ReturnType<typeof vi.fn>;
		getOrThrow: ReturnType<typeof vi.fn>;
	};

	beforeEach(() => {
		users = {
			findOne: vi.fn(async () => null),
			findOneBy: vi.fn(),
			create: vi.fn((values) => ({ ...values })),
			// Mimic the database generating the primary key on insert.
			save: vi.fn(async (user: { id?: string }) => {
				user.id ??= 'generated-user-id';
				return user;
			}),
			update: vi.fn(async () => undefined),
		};
		jwt = { signAsync: vi.fn(async () => 'signed-token') };
		config = {
			get: vi.fn(() => '7d'),
			getOrThrow: vi.fn(() => 'test-secret'),
		};

		service = new AuthService(users as never, jwt as never, config as never);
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
		expect(jwt.signAsync.mock.calls[0][0]).toMatchObject({
			sub: 'generated-user-id',
			role: UserRole.Supplier,
			tokenType: 'access',
		});
		expect(users.save.mock.invocationCallOrder[0]).toBeLessThan(
			jwt.signAsync.mock.invocationCallOrder[0],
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

	it('returns the database-backed profile for /auth/me', async () => {
		users.findOneBy.mockResolvedValueOnce({
			id: 'user-1',
			email: 'abel@perago.test',
			name: 'Abel Tesfaye',
			role: UserRole.ProcurementOfficer,
		});

		await expect(service.getProfile('user-1')).resolves.toEqual({
			userId: 'user-1',
			email: 'abel@perago.test',
			name: 'Abel Tesfaye',
			role: UserRole.ProcurementOfficer,
		});
	});

	it('rejects a token without a subject or an unknown user', async () => {
		await expect(service.getProfile(undefined)).rejects.toBeInstanceOf(
			UnauthorizedException,
		);

		users.findOneBy.mockResolvedValueOnce(null);
		await expect(
			service.getProfile('missing-user'),
		).rejects.toBeInstanceOf(UnauthorizedException);
	});
});

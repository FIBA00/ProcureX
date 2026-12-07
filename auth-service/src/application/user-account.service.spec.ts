import { UnauthorizedException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { UserAccountService } from './user-account.service.js';
import { UserRole } from '../enums/user-roles.enum.js';

describe('UserAccountService', () => {
	let service: UserAccountService;
	let users: {
		findOneBy: ReturnType<typeof vi.fn>;
	};

	beforeEach(() => {
		users = {
			findOneBy: vi.fn(),
		};
		service = new UserAccountService(users as never);
	});

	it('returns a profile for an existing user', async () => {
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

	it('rejects a missing subject or unknown user', async () => {
		await expect(service.getProfile(undefined)).rejects.toBeInstanceOf(
			UnauthorizedException,
		);

		users.findOneBy.mockResolvedValueOnce(null);
		await expect(
			service.getProfile('missing-user'),
		).rejects.toBeInstanceOf(UnauthorizedException);
	});
});

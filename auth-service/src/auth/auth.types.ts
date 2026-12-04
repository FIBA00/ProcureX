import type { UserRole } from './enums/user-roles.enum.js';

export interface JwtPayload {
	sub: string;
	role: UserRole;
	tokenType?: 'access' | 'refresh';
}


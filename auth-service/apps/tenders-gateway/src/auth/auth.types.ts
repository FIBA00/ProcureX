import type { UserRole } from './enums/user-roles.enum.js';

export interface JwtPayload {
	sub: string;
	role: UserRole;
	tokenType?: 'access' | 'refresh';
}

// what the rest of the app sees as req.user built from the DB, never from the client
export interface AuthUser {
	userId: string;
	email: string;
	name: string;
	role: UserRole;
}

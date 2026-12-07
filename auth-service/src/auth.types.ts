import type { UserRole } from './enums/user-roles.enum.js';

export interface JwtPayload {
	sub: string;
	role: UserRole;
	tokenType: 'access' | 'refresh';
}

export interface TokenPair {
	accessToken: string;
	refreshToken: string;
}

export interface AuthResult extends TokenPair {
	userId: string;
	email: string;
	name: string;
	role: UserRole;
}


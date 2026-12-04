// Roles exactly as the NestJS backend stores them (see user-roles.enum.ts).
export type UserRole = "procurement_officer" | "supplier" | "admin";

export interface CurrentUser {
	userId: string;
	role: UserRole;
	email?: string | null;
	name?: string | null;
	vendorId?: string | null;
}

type AuthUserSummary = Pick<CurrentUser, "userId" | "role"> & {
	email?: string | null;
	name?: string | null;
};

/** Body returned by POST /auth/login and POST /auth/signup. */
export interface LoginResponse {
	accessToken?: string;
	user: AuthUserSummary;
}

/** Body returned by POST /auth/refresh. */
export interface RefreshResponse {
	accessToken: string;
	user: AuthUserSummary;
}

/**
 * Raw body returned by GET /auth/me.
 * Older tokens echoed the JWT payload (`sub`); the endpoint now returns the
 * database-backed user (`userId`, `name`, `email`).
 */
export interface MeApiResponse {
	message: string;
	user: {
		userId?: string;
		sub?: string;
		role: UserRole;
		email?: string | null;
		name?: string | null;
		tokenType?: "access" | "refresh";
	};
}

/** Normalized shape the app stores in Redux. */
export interface MeResponse {
	user: CurrentUser;
}

export type UserRole =
	| "VENDOR"
	| "PROCUREMENT_OFFICER"
	| "BIDDER"
	| "ADMIN"
	| "vendor"
	| "admin"
	| "customer"
	| "procurement_officer";

export interface CurrentUser {
	userId: string;
	role: UserRole;
	email?: string;
	vendorId?: string | null;
}

export interface LoginResponse {
	accessToken?: string;
	user: Pick<CurrentUser, "userId" | "role"> & {
		vendorId?: string | null;
		email?: string;
	};
}

/** Complete user information returned by the current-user endpoint. */
export interface MeResponse {
	user: CurrentUser;
}

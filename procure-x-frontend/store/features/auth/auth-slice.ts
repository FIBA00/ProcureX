import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { CurrentUser } from "@/types/auth";

interface AuthState {
	user: CurrentUser | null;
	token: string | null;
	hydrated: boolean;
}

const SESSION_COOKIE_MAX_AGE = 7 * 24 * 60 * 60;

function updateSessionCookie(isAuthenticated: boolean) {
	if (typeof document === "undefined") {
		return;
	}

	const secure = window.location.protocol === "https:" ? "; Secure" : "";
	document.cookie = isAuthenticated
		? `auth_session=1; Path=/; Max-Age=${SESSION_COOKIE_MAX_AGE}; SameSite=Lax${secure}`
		: `auth_session=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
}

const initialToken =
	typeof window !== "undefined" ? localStorage.getItem("token") : null;

const initialState: AuthState = {
	user: null,
	token: initialToken,
	hydrated: false,
};

const authSlice = createSlice({
	name: "auth",
	initialState,
	reducers: {
		setCredentials(
			state,
			action: PayloadAction<{ user: CurrentUser; token?: string }>,
		) {
			state.user = action.payload.user;
			updateSessionCookie(true);
			if (action.payload.token) {
				state.token = action.payload.token;
				if (typeof window !== "undefined") {
					localStorage.setItem("token", action.payload.token);
				}
			}
			state.hydrated = true;
		},
		setUser(state, action: PayloadAction<CurrentUser | null>) {
			state.user = action.payload;
			state.hydrated = true;
			updateSessionCookie(action.payload !== null);
		},
		logout(state) {
			state.user = null;
			state.token = null;
			state.hydrated = true;
			if (typeof window !== "undefined") {
				localStorage.removeItem("token");
			}
			updateSessionCookie(false);
		},
	},
});

export const { setCredentials, setUser, logout } = authSlice.actions;
export default authSlice.reducer;

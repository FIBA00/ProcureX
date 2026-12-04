import { api } from "@/store/base-api";
import {
	logout,
	setCredentials,
	setUser,
} from "@/store/features/auth/auth-slice";
import type {
	LoginResponse,
	MeApiResponse,
	MeResponse,
} from "@/types/auth";
import { RegisterValues, type LoginValues } from "@/schemas/auth.schema";
import type { AppDispatch } from "@/store/store";

function refreshCurrentUser(dispatch: AppDispatch) {
	dispatch(
		authApi.endpoints.getMe.initiate(undefined, { forceRefetch: true }),
	);
}

export const authApi = api.injectEndpoints({
	endpoints: (build) => ({
		login: build.mutation<LoginResponse, LoginValues>({
			query: (body) => ({ url: "/auth/login", method: "POST", body }),
			async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
				try {
					const { data } = await queryFulfilled;
					if (data?.user) {
						dispatch(
							setCredentials({
								user: data.user,
								token: data.accessToken,
							}),
						);
					}
				} catch {
					return;
				}
				refreshCurrentUser(dispatch);
			},
		}),
		register: build.mutation<LoginResponse, RegisterValues>({
			query: (body) => ({ url: "/auth/signup", method: "POST", body }),
			async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
				try {
					const { data } = await queryFulfilled;
					if (data?.user) {
						dispatch(
							setCredentials({
								user: data.user,
								token: data.accessToken,
							}),
						);
					}
				} catch {
					return;
				}
				refreshCurrentUser(dispatch);
			},
		}),

		getMe: build.query<MeResponse, void>({
			query: () => ({ url: "/auth/me", method: "GET" }),
			// /auth/me returns the database user; fall back to the JWT `sub`
			// so tokens issued before that change keep working.
			transformResponse: (response: MeApiResponse): MeResponse => ({
				user: {
					userId: response.user.userId ?? response.user.sub ?? "",
					role: response.user.role,
					email: response.user.email ?? null,
					name: response.user.name ?? null,
				},
			}),
			providesTags: ["Me"],
			async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
				try {
					const { data } = await queryFulfilled;
					dispatch(setUser(data.user));
				} catch {
					// The base query already refreshes and clears the session on a
					// real 401. A network blip must not sign the user out.
				}
			},
		}),

		logout: build.mutation<void, void>({
			query: () => ({ url: "/auth/logout", method: "POST" }),
			async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
				try {
					await queryFulfilled;
				} finally {
					dispatch(logout());
					dispatch(api.util.resetApiState());
				}
			},
		}),
	}),
});

export const {
	useLoginMutation,
	useRegisterMutation,
	useGetMeQuery,
	useLogoutMutation,
} = authApi;

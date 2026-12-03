import { api } from "@/store/base-api";
import {
	logout,
	setCredentials,
	setUser,
} from "@/store/features/auth/auth-slice";
import type { LoginResponse, MeResponse } from "@/types/auth";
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
			providesTags: ["Me"],
			async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
				try {
					const { data } = await queryFulfilled;
					dispatch(setUser(data.user));
				} catch {
					dispatch(logout());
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

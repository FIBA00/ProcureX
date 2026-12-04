import {
	createApi,
	fetchBaseQuery,
	type BaseQueryFn,
	type FetchArgs,
	type FetchBaseQueryError,
} from "@reduxjs/toolkit/query/react";
import { logout, setCredentials } from "./features/auth/auth-slice";
import type { RootState } from "./store";
import type { RefreshResponse } from "@/types/auth";

// One list of tags for the whole app. "as const" makes each string a literal type.
export const TAG_TYPES = ["Bid", "Vendor", "Me"] as const;
export type ApiTagType = (typeof TAG_TYPES)[number];

const rawBaseQuery = fetchBaseQuery({
	baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1",
	credentials: "include",
	prepareHeaders: (headers, { getState }) => {
		const stateToken = (getState() as RootState).auth?.token;
		const localToken =
			typeof window !== "undefined"
				? localStorage.getItem("token")
				: null;
		const token = stateToken ?? localToken;
		if (token) {
			headers.set("Authorization", `Bearer ${token}`);
		}
		return headers;
	},
});

const baseQueryWithAuth: BaseQueryFn<
	string | FetchArgs,
	unknown,
	FetchBaseQueryError
> = async (args, api, extraOptions) => {
	const result = await rawBaseQuery(args, api, extraOptions);
	const url = typeof args === "string" ? args : args.url;
	const isAuthEndpoint =
		url === "/auth/login" ||
		url === "/auth/signup" ||
		url === "/auth/refresh" ||
		url === "/auth/logout";

	if (result.error?.status === 401 && !isAuthEndpoint) {
		const refreshResult = await rawBaseQuery(
			{ url: "/auth/refresh", method: "POST" },
			api,
			extraOptions,
		);

		if (refreshResult.data) {
			// Keep Redux/localStorage in sync with the rotated access token.
			// Otherwise the retry would send the expired Bearer token again and
			// the backend (which prefers the Authorization header) would 401.
			const refreshed = refreshResult.data as RefreshResponse;
			api.dispatch(
				setCredentials({
					user: refreshed.user,
					token: refreshed.accessToken,
				}),
			);
			return await rawBaseQuery(args, api, extraOptions);
		}

		api.dispatch(logout());
	}
	return result;
};

export const api = createApi({
	reducerPath: "api",
	baseQuery: baseQueryWithAuth,
	tagTypes: [
		"Bid",
		"Bids",
		"Vendor",
		"Me",
		"Product",
		"Order",
		"Tenders",
		"Analytics",
		"Billing",
		"MyBids",
		"Notifications",
	],
	endpoints: () => ({}),
});

"use client";

import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { api } from "@/store/base-api";
import authReducer from "@/store/features/auth/auth-slice";

// A factory, so each request or browser session gets its own store instance, and the cache is not shared between users.

const rootReducer = combineReducers({
	auth: authReducer,
	[api.reducerPath]: api.reducer,
});

export function makeStore() {
	return configureStore({
		reducer: rootReducer,
		middleware: (getDefault) => getDefault().concat(api.middleware),
	});
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<typeof rootReducer>;
export type AppDispatch = AppStore["dispatch"];

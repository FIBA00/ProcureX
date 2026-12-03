"use client";

import { useState, type ReactNode } from "react";
import { Provider } from "react-redux";
import { makeStore, type AppStore } from "./store";

export function StoreProvider({ children }: { children: ReactNode }) {
	// useState keeps one store per component instance, not shared across users.
	const [store] = useState<AppStore>(() => makeStore());
	return <Provider store={store}>{children}</Provider>;
}

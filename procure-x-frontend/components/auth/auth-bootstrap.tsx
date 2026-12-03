"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useGetMeQuery } from "@/store/features/auth/auth-api";
import { useCurrentUser } from "@/store/features/auth/use-current-user";
import { useAppSelector } from "@/store/hooks";

export function AuthBootstrap({ children }: { children: React.ReactNode }) {
	const { isLoading } = useGetMeQuery();
	const hydrated = useAppSelector((state) => state.auth.hydrated);
	const user = useCurrentUser();
	const pathname = usePathname();
	const router = useRouter();

	useEffect(() => {
		if (hydrated && !user) {
			router.replace(`/login?next=${encodeURIComponent(pathname)}`);
		}
	}, [hydrated, pathname, router, user]);

	if (!hydrated || isLoading || !user) {
		return (
			<p className="p-8 text-sm text-muted-foreground">
				Checking your session...
			</p>
		);
	}

	return children;
}

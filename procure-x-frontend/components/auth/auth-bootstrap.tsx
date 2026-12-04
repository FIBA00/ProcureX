"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useGetMeQuery } from "@/store/features/auth/auth-api";
import { useCurrentUser } from "@/store/features/auth/use-current-user";
import { useAppSelector } from "@/store/hooks";
import { FullScreenLoader } from "@/components/FullScreenLoader";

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
		return <FullScreenLoader label="Checking your session..." />;
	}

	return children;
}

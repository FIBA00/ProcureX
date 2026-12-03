import { useAppSelector } from "@/store/hooks";

export function useCurrentUser() {
	return useAppSelector((state) => state.auth.user);
}

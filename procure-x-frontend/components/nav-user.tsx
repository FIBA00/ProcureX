"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar,
} from "@/components/ui/sidebar";
import { ChevronsUpDown, LogOut, UserRound } from "lucide-react";
import { useLogoutMutation } from "@/store/features/auth/auth-api";
import type { CurrentUser } from "@/types/auth";

export function NavUser({ user }: { user: CurrentUser }) {
	const router = useRouter();
	const { isMobile } = useSidebar();
	const [logout] = useLogoutMutation();
	const name =
		user.name?.trim() || user.email || user.userId || "Account";
	const initials = name.slice(0, 2).toUpperCase();
	const roleLabel = user.role.replace(/_/g, " ");

	const handleLogout = async () => {
		try {
			await logout().unwrap();
			toast.success("Logged out successfully");
		} catch {
			toast.error(
				"Could not complete server logout. Your local session was cleared.",
			);
		} finally {
			router.replace("/login");
			router.refresh();
		}
	};

	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<DropdownMenu>
					<DropdownMenuTrigger
						render={
							<SidebarMenuButton
								size="lg"
								className="aria-expanded:bg-muted"
							/>
						}
					>
						<Avatar>
							<AvatarFallback>{initials}</AvatarFallback>
						</Avatar>
						<div className="grid flex-1 text-left text-sm leading-tight">
							<span className="truncate font-medium">{name}</span>
							<span className="truncate text-xs capitalize text-muted-foreground">
								{roleLabel}
							</span>
						</div>
						<ChevronsUpDown className="ml-auto size-4" />
					</DropdownMenuTrigger>
					<DropdownMenuContent
						className="w-56"
						side={isMobile ? "bottom" : "right"}
						align="end"
						sideOffset={4}
					>
						<DropdownMenuItem render={<Link href="/profile" />}>
							<UserRound />
							Account
						</DropdownMenuItem>
						<DropdownMenuSeparator />
						<DropdownMenuItem
							variant="destructive"
							onClick={handleLogout}
						>
							<LogOut />
							Log out
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</SidebarMenuItem>
		</SidebarMenu>
	);
}

"use client";

import Link from "next/link";
import {
	BarChart3,
	Building2,
	FileText,
	LayoutDashboard,
	ShoppingBasket,
} from "lucide-react";

import { NavMain } from "@/components/nav-main";
import { NavUser } from "@/components/nav-user";
import { useCurrentUser } from "@/store/features/auth/use-current-user";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarRail,
} from "@/components/ui/sidebar";

const navigation = [
	{ title: "Dashboard", url: "/dashboard", icon: <LayoutDashboard /> },
	{ title: "Tenders", url: "/tenders", icon: <ShoppingBasket /> },
	{ title: "Bids", url: "/bids", icon: <FileText /> },
	{ title: "Vendors", url: "/vendors", icon: <Building2 /> },
	{ title: "Analytics", url: "/analytics", icon: <BarChart3 /> },
];

export function AppSidebar(props: React.ComponentProps<typeof Sidebar>) {
	const user = useCurrentUser();
	const role = user?.role;

	const isSupplier = role === "supplier";

	const filteredNavigation = navigation.filter((item) => {
		if (isSupplier) {
			return item.url !== "/vendors" && item.url !== "/analytics";
		}
		return true;
	});

	return (
		<Sidebar collapsible="icon" {...props}>
			<SidebarHeader>
				<SidebarMenu>
					<SidebarMenuItem>
						<SidebarMenuButton
							size="lg"
							tooltip="ProcureX"
							render={<Link href="/dashboard" />}
						>
							<div className="flex size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
								<Building2 className="size-4" />
							</div>
							<span className="font-semibold">ProcureX</span>
						</SidebarMenuButton>
					</SidebarMenuItem>
				</SidebarMenu>
			</SidebarHeader>
			<SidebarContent>
				<NavMain items={filteredNavigation} />
			</SidebarContent>
			<SidebarFooter>{user && <NavUser user={user} />}</SidebarFooter>
			<SidebarRail />
		</Sidebar>
	);
}

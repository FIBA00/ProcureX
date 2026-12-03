"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";

const routeNames: Record<string, string> = {
	"/dashboard": "Dashboard",
	"/profile": "Account",
	"/tenders": "Tenders",
	"/bids": "Bids",
	"/vendors": "Vendors",
	"/analytics": "Analytics",
	"/about": "About",
	"/practice": "Practice",
};

function getPageTitle(pathname: string) {
	if (pathname === "/tenders/create") {
		return "Create tender";
	}

	if (pathname.startsWith("/tenders/")) {
		return "Tender details";
	}

	return routeNames[pathname] ?? "Workspace";
}

export function AppHeader() {
	const pathname = usePathname();

	return (
		<header className="flex h-16 shrink-0 items-center gap-2 border-b px-4 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
			<SidebarTrigger className="-ml-1" />
			<Separator orientation="vertical" className="mr-2 h-4" />
			<Breadcrumb>
				<BreadcrumbList>
					<BreadcrumbItem className="hidden md:block">
						<BreadcrumbLink render={<Link href="/dashboard" />}>
							Perago
						</BreadcrumbLink>
					</BreadcrumbItem>
					<BreadcrumbSeparator className="hidden md:block" />
					<BreadcrumbItem>
						<BreadcrumbPage>
							{getPageTitle(pathname)}
						</BreadcrumbPage>
					</BreadcrumbItem>
				</BreadcrumbList>
			</Breadcrumb>
		</header>
	);
}

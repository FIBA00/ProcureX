"use client";

import { Fragment } from "react";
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
import { NotificationBell } from "@/components/notifications/notification-bell";

const sectionNames: Record<string, string> = {
	dashboard: "Dashboard",
	profile: "Account",
	tenders: "Tenders",
	bids: "Bids",
	vendors: "Vendors",
	analytics: "Analytics",
	about: "About",
	practice: "Practice",
};

interface Crumb {
	label: string;
	href?: string;
}

function getBreadcrumbs(pathname: string): Crumb[] {
	const crumbs: Crumb[] = [
		{
			label: "ProcureX",
			href: pathname === "/dashboard" ? undefined : "/dashboard",
		},
	];

	if (pathname === "/dashboard") {
		return crumbs;
	}

	const segments = pathname.split("/").filter(Boolean);
	const [section, child, grandchild] = segments;
	let current: string;

	if (section === "tenders" && child === "create") {
		current = "New requisition";
	} else if (section === "tenders" && child && grandchild === "billing") {
		current = "Billing";
	} else if (section === "tenders" && child) {
		current = "Tender details";
	} else if (section === "bids" && child === "submit") {
		current = "Submit bid";
	} else {
		current = sectionNames[section] ?? "Workspace";
	}

	crumbs.push({ label: current });
	return crumbs;
}

export function AppHeader() {
	const pathname = usePathname();
	const crumbs = getBreadcrumbs(pathname);

	return (
		<header className="flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
			<SidebarTrigger className="-ml-1" />
			<Separator orientation="vertical" className="mr-2 h-4" />
			<Breadcrumb>
				<BreadcrumbList>
					{crumbs.map((crumb, index) => {
						const isLast = index === crumbs.length - 1;

						return (
							<Fragment key={`${crumb.label}-${index}`}>
								{index > 0 && <BreadcrumbSeparator />}
								<BreadcrumbItem>
									{isLast || !crumb.href ? (
										<BreadcrumbPage
											className={
												isLast
													? "font-medium text-foreground"
													: undefined
											}
										>
											{crumb.label}
										</BreadcrumbPage>
									) : (
										<BreadcrumbLink
											render={
												<Link href={crumb.href} />
											}
										>
											{crumb.label}
										</BreadcrumbLink>
									)}
								</BreadcrumbItem>
							</Fragment>
						);
					})}
				</BreadcrumbList>
			</Breadcrumb>
			<div className="ml-auto flex items-center gap-2">
				<NotificationBell />
			</div>
		</header>
	);
}

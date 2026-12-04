"use client";

import Link from "next/link";
import {
	ArrowUpRight,
	Building2,
	FileText,
	ShoppingBasket,
} from "lucide-react";
import { useCurrentUser } from "@/store/features/auth/use-current-user";

// Opt out of instant-navigation validation for this static dashboard shell.
export const instant = false;

const sections = [
	{
		title: "Tenders",
		description: "Browse and manage procurement opportunities.",
		href: "/tenders",
		icon: ShoppingBasket,
	},
	{
		title: "Bids",
		description: "Review submitted bids and proposals.",
		href: "/bids",
		icon: FileText,
	},
	{
		title: "Vendors",
		description: "Manage vendor records.",
		href: "/vendors",
		icon: Building2,
	},
];

export default function DashboardPage() {
	const currentUser = useCurrentUser();
	const isSupplier = currentUser?.role === "supplier";

	const visibleSections = sections.filter((s) => {
		if (isSupplier && s.href === "/vendors") {
			return false;
		}
		return true;
	});

	return (
		<section className="flex min-h-[calc(100svh-8rem)] w-full flex-col gap-6">
			<header>
				<p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
					ProcureX workspace
				</p>
				<h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
					Dashboard
				</h1>
				<p className="mt-1.5 text-sm text-muted-foreground sm:text-base">
					Choose a workspace to continue.
				</p>
			</header>

			<div className="grid flex-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
				{visibleSections.map(({ title, description, href, icon: Icon }) => (
					<Link
						key={href}
						href={href}
						className="group flex min-h-48 flex-col justify-between rounded-xl border bg-card p-6 transition-colors hover:bg-muted/50"
					>
						<div className="flex items-center justify-between">
							<Icon className="size-5 text-primary" />
							<ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
						</div>
						<div>
							<h2 className="font-semibold">{title}</h2>
							<p className="mt-1 text-sm text-muted-foreground">
								{description}
							</p>
						</div>
					</Link>
				))}
			</div>
		</section>
	);
}

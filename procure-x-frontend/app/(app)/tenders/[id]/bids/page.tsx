"use client";

import { use } from "react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { useGetTenderBidsQuery } from "@/store/features/tenders/tenders-api";

export default function TenderBidsPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = use(params);
	const { data: bids, isLoading, isError } = useGetTenderBidsQuery(id);

	const tenderBids = bids ?? [];

	if (isLoading) {
		return (
			<section className="mx-auto w-full max-w-3xl space-y-6">
				<header>
					<p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
						Bids / Details
					</p>
					<h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
						Bid submissions
					</h1>
				</header>
				<p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
					Loading bids...
				</p>
			</section>
		);
	}

	if (isError) {
		return (
			<section className="mx-auto w-full max-w-3xl space-y-6">
				<header>
					<p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
						Bids / Details
					</p>
					<h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
						Bid submissions
					</h1>
				</header>
				<p
					role="alert"
					className="rounded-xl border bg-card p-5 text-sm text-destructive"
				>
					Could not load bids.
				</p>
			</section>
		);
	}

	return (
		<section className="mx-auto w-full max-w-3xl space-y-6">
			<nav className="flex items-center gap-2 shrink-0 text-xs text-muted-foreground">
				<Link href="/tenders" className="hover:text-foreground">
					Tenders
				</Link>
				<span className="text-muted-foreground/50">/</span>
				<Link
					href={`/tenders/${id}`}
					className="hover:text-foreground"
				>
					Tender details
				</Link>
				<span className="text-muted-foreground/50">/</span>
				<span className="text-foreground">Bid submissions</span>
			</nav>
			<header>
				<p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
					Tenders / Bid submissions
				</p>
				<h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
					Bid submissions
				</h1>
				<p className="mt-1.5 text-sm text-muted-foreground sm:text-base">
					View bid submissions for tender #{id}.
				</p>
			</header>

			{!isLoading && !isError && tenderBids.length === 0 && (
				<div className="rounded-xl border bg-card p-6 text-center">
					<p className="text-sm text-muted-foreground">
						No bids at all.
					</p>
				</div>
			)}

			{!isLoading && !isError && tenderBids.length > 0 && (
				<ul className="space-y-2">
					{tenderBids.map((bid) => (
						<li
							key={bid.id}
							className="flex items-center justify-between gap-4 rounded-lg border bg-background px-4 py-3 cursor-pointer hover:bg-accent transition-colors"
						>
							<Link
								href={`/tenders/${id}`}
								className="flex items-center justify-between gap-4 w-full"
							>
								<div className="min-w-0">
									<p className="truncate font-medium">
										{bid.supplierName ?? "Supplier"}
									</p>
									<p className="mt-1 text-sm text-muted-foreground">
										Tender #{id}
									</p>
								</div>
								<span className="shrink-0 font-semibold text-primary">
									{bid.decryptedAmount
										? `$${bid.decryptedAmount}`
										: "—"}
								</span>
							</Link>
						</li>
					))}
				</ul>
			)}
		</section>
	);
}

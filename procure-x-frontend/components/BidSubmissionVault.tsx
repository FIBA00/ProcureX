"use client";

import Link from "next/link";

import { useGetTenderBidsQuery } from "@/store/features/tenders/tenders-api";

interface BidSubmissionVaultProps {
	tenderId: string;
}

export function BidSubmissionVault({ tenderId }: BidSubmissionVaultProps) {
	const { data: bids, isLoading, isError } = useGetTenderBidsQuery(tenderId);

	const tenderBids = bids ?? [];

	if (isLoading) {
		return (
			<p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
				Loading bids...
			</p>
		);
	}

	if (isError) {
		return (
			<p role="alert" className="rounded-xl border bg-card p-5 text-sm text-destructive">
				Could not load bids.
			</p>
		);
	}

	if (tenderBids.length === 0) {
		return (
			<div className="rounded-xl border bg-card p-5 text-sm text-muted-foreground text-center">
				No bids at all.
			</div>
		);
	}

	return (
		<ul className="space-y-2">
			{tenderBids.map((bid) => (
				<li
					key={bid.id}
					className="flex items-center justify-between gap-4 rounded-lg border bg-background px-4 py-3 cursor-pointer hover:bg-accent transition-colors"
				>
					<Link
						href={`/tenders/${tenderId}`}
						className="flex items-center justify-between gap-4 w-full"
					>
						<div className="min-w-0">
							<p className="truncate font-medium">
								{bid.supplierName ?? "Supplier"}
							</p>
							<p className="mt-1 text-sm text-muted-foreground">
								Tender #{tenderId}
							</p>
						</div>
						<span className="shrink-0 font-semibold text-primary">
							{bid.decryptedAmount ? `$${bid.decryptedAmount}` : "—"}
						</span>
					</Link>
				</li>
			))}
		</ul>
	);
}

"use client";

import { useGetBidSubmissionsQuery } from "@/store/features/bidding/bid-submissions-api";
import { CreateBidForm } from "@/components/create-bid-form";

export default function BidsPage() {
	const { data: bids, isLoading, isError } = useGetBidSubmissionsQuery();

	return (
		<div className="flex min-h-[calc(100svh-8rem)] w-full min-w-0 flex-col gap-5">
			<header>
				<p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
					Marketplace / Tenders
				</p>
				<h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
					Bids &amp; proposals
				</h1>
				<p className="mt-1.5 text-sm text-muted-foreground sm:text-base">
					Review submitted bids and create a proposal.
				</p>
			</header>

			<div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(20rem,1fr)]">
				<section className="flex min-h-[26rem] min-w-0 flex-col overflow-hidden rounded-xl border bg-card">
					<div className="flex items-center justify-between gap-4 border-b px-4 py-3 sm:px-5">
						<div>
							<h2 className="font-semibold">Submitted bids</h2>
							<p className="text-sm text-muted-foreground">
								Your bids and proposals
							</p>
						</div>
						<span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary">
							{bids?.length ?? 0}
						</span>
					</div>

					{isLoading && (
						<p className="p-5 text-sm text-muted-foreground">
							Loading bids...
						</p>
					)}
					{isError && (
						<p
							role="alert"
							className="p-5 text-sm text-destructive"
						>
							Could not load bids.
						</p>
					)}
					{!isLoading && !isError && bids?.length === 0 && (
						<p className="p-5 text-sm text-muted-foreground">
							No bids found. Submit a bid using the form.
						</p>
					)}

					{bids && bids.length > 0 && (
						<ul className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4 sm:p-5">
							{bids.map((bid) => (
								<li
									key={bid.id}
									className="flex items-center justify-between gap-4 rounded-lg border bg-background px-4 py-3"
								>
									<div className="min-w-0">
										<p className="truncate font-medium">
											{bid.companyName}
										</p>
										<p className="mt-1 text-sm text-muted-foreground">
											Tender #{bid.tenderReference}
										</p>
									</div>
									<span className="shrink-0 font-semibold text-primary">
										${bid.bidAmount.toLocaleString()}
									</span>
								</li>
							))}
						</ul>
					)}
				</section>

				<section className="min-w-0 rounded-xl border bg-card p-4 sm:p-5">
					<div className="mb-4">
						<h2 className="font-semibold">Create a bid</h2>
						<p className="text-sm text-muted-foreground">
							Submit your proposal details and bid amount.
						</p>
					</div>
					<CreateBidForm />
				</section>
			</div>
		</div>
	);
}

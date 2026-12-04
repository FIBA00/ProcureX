"use client";

import { useGetTenderAnalyticsQuery } from "@/store/features/tenders/tenders-api";

export default function AnalyticsPage() {
	const { data, isLoading, isError } = useGetTenderAnalyticsQuery();

	return (
		<section className="mx-auto w-full max-w-6xl space-y-6">
			<div>
				<p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
					Procurement overview
				</p>
				<h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
					Analytics
				</h1>
				<p className="mt-1.5 text-sm text-muted-foreground sm:text-base">
					Review tender activity and submitted bids.
				</p>
			</div>

			{isLoading && (
				<p className="text-sm text-muted-foreground">
					Loading analytics...
				</p>
			)}
			{isError && (
				<p role="alert" className="text-sm text-destructive">
					Could not load tender analytics.
				</p>
			)}
			{!isLoading && !isError && data?.length === 0 && (
				<p className="rounded-lg border p-6 text-sm text-muted-foreground">
					No tender analytics available.
				</p>
			)}
			{data && data.length > 0 && (
				<ul className="divide-y rounded-xl border bg-card">
					{data.map((tender) => (
						<li
							key={tender.tenderId}
							className="flex flex-wrap items-center justify-between gap-4 p-4"
						>
							<div className="min-w-0">
								<p className="truncate font-medium">
									{tender.tenderTitle}
								</p>
								<p className="mt-1 text-sm text-muted-foreground">
									{tender.referenceNumber}
								</p>
							</div>
							<div className="flex gap-6 text-sm">
								<div>
									<p className="text-muted-foreground">
										Bids
									</p>
									<p className="font-medium">
										{tender.totalBids}
									</p>
								</div>
								<div>
									<p className="text-muted-foreground">
										Budget
									</p>
									<p className="font-medium">
										{tender.estimatedBudget}
									</p>
								</div>
							</div>
						</li>
					))}
				</ul>
			)}
		</section>
	);
}

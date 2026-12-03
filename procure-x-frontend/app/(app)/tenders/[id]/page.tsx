"use client";

import { use } from "react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { useGetTenderAnalyticsQuery } from "@/store/features/tenders/tenders-api";

function formatAmount(value: string) {
	const amount = Number(value);
	return Number.isFinite(amount) ? `${amount.toLocaleString()} ETB` : value;
}

function formatDate(value: string) {
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function TenderDetailsPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = use(params);
	const { data: tenders, isLoading, isError } = useGetTenderAnalyticsQuery();
	const tender = tenders?.find((item) => item.tenderId === id);

	return (
		<section className="mx-auto w-full max-w-5xl space-y-6">
			<header>
				<p className="text-sm font-medium text-muted-foreground">
					Tenders / Details
				</p>
				<h1 className="mt-1 text-3xl font-semibold tracking-tight">
					Tender details
				</h1>
			</header>

			{isLoading && (
				<p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
					Loading tender...
				</p>
			)}
			{isError && (
				<p
					role="alert"
					className="rounded-xl border bg-card p-5 text-sm text-destructive"
				>
					Could not load tender details.
				</p>
			)}
			{!isLoading && !isError && !tender && (
				<p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
					Tender not found.
				</p>
			)}
			{tender && (
				<div className="space-y-5">
					<div className="rounded-xl border bg-card p-5 sm:p-6">
						<div className="flex flex-wrap items-start justify-between gap-4">
							<div>
								<p className="text-sm text-muted-foreground">
									{tender.referenceNumber}
								</p>
								<h2 className="mt-1 text-xl font-semibold">
									{tender.tenderTitle}
								</h2>
							</div>
							<span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
								{tender.tenderStatus}
							</span>
						</div>
						<dl className="mt-6 grid gap-5 border-t pt-5 sm:grid-cols-3">
							<div>
								<dt className="text-sm text-muted-foreground">
									Estimated budget
								</dt>
								<dd className="mt-1 font-medium">
									{formatAmount(tender.estimatedBudget)}
								</dd>
							</div>
							<div>
								<dt className="text-sm text-muted-foreground">
									Closing date
								</dt>
								<dd className="mt-1 font-medium">
									{formatDate(tender.closingAt)}
								</dd>
							</div>
							<div>
								<dt className="text-sm text-muted-foreground">
									Submitted bids
								</dt>
								<dd className="mt-1 font-medium">
									{tender.totalBids}
								</dd>
							</div>
						</dl>
					</div>

					<Link
						href={`/tenders/${tender.tenderId}/billing`}
						className={buttonVariants({ variant: "outline" })}
					>
						View billing
					</Link>
				</div>
			)}
		</section>
	);
}

"use client";

import { use } from "react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { useGetTenderBillingQuery } from "@/store/features/tenders/tenders-api";

function formatAmount(value: string | null) {
	if (value === null) {
		return "—";
	}

	const amount = Number(value);
	return Number.isFinite(amount) ? `${amount.toLocaleString()} ETB` : value;
}

function formatDate(value: string | null) {
	if (!value) {
		return "—";
	}

	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function TenderBillingPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = use(params);
	const { data, isLoading, isError } = useGetTenderBillingQuery(id);
	const tender = data?.[0];
	const invoices = data?.filter((item) => item.invoiceId !== null) ?? [];

	return (
		<section className="mx-auto w-full max-w-5xl space-y-6">
			<nav className="flex items-center gap-2 shrink-0 text-xs text-muted-foreground">
				<Link href="/dashboard" className="hover:text-foreground">
					Home
				</Link>
				<span className="text-muted-foreground/50">/</span>
				<Link href="/tenders" className="hover:text-foreground">
					Tenders
				</Link>
				<span className="text-muted-foreground/50">/</span>
				<span className="text-foreground">Billing</span>
			</nav>
			<header>
				<p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
					Tenders / Billing
				</p>
				<h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
					Billing details
				</h1>
				{tender && (
					<p className="mt-1.5 text-sm text-muted-foreground sm:text-base">
						{tender.referenceNumber} · {tender.tenderTitle}
					</p>
				)}
			</header>

			{isLoading && (
				<p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
					Loading billing details...
				</p>
			)}
			{isError && (
				<p
					role="alert"
					className="rounded-xl border border-destructive/20 bg-destructive/5 p-5 text-sm text-destructive"
				>
					Could not load billing details.
				</p>
			)}
			{!isLoading && !isError && !tender && (
				<p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
					No billing record was found for this tender.
				</p>
			)}
			{!isLoading && !isError && tender && (
				<div className="space-y-5">
					<div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
						<Link
							href="/tenders"
							className={buttonVariants({ variant: "outline" })}
						>
							&lt; Back
						</Link>
						<Link
							href={`/tenders/${id}`}
							className={buttonVariants({ variant: "default" })}
						>
							Back to tender
						</Link>
					</div>
					<div className="grid gap-4 sm:grid-cols-2">
						<div className="rounded-xl border bg-card p-5">
							<p className="text-sm text-muted-foreground">
								Estimated tender budget
							</p>
							<p className="mt-2 text-2xl font-semibold">
								{formatAmount(tender.estimatedBudget)}
							</p>
						</div>
						<div className="rounded-xl border bg-card p-5">
							<p className="text-sm text-muted-foreground">
								Invoice records
							</p>
							<p className="mt-2 text-2xl font-semibold">
								{invoices.length}
							</p>
						</div>
					</div>

					<section className="overflow-hidden rounded-xl border bg-card">
						<div className="border-b px-5 py-4">
							<h2 className="font-semibold">Invoices</h2>
						</div>
						{invoices.length === 0 ? (
							<p className="p-5 text-sm text-muted-foreground">
								No invoices are associated with this tender yet.
							</p>
						) : (
							<ul className="divide-y">
								{invoices.map((invoice) => (
									<li
										key={invoice.invoiceId}
										className="flex flex-wrap items-center justify-between gap-4 p-5"
									>
										<div>
											<p className="font-medium">
												Invoice {invoice.invoiceId}
											</p>
											<p className="mt-1 text-sm text-muted-foreground">
												Paid at{" "}
												{formatDate(invoice.paidAt)}
											</p>
										</div>
										<div className="text-right">
											<p className="font-semibold">
												{formatAmount(
													invoice.invoiceAmount,
												)}
											</p>
											<p className="mt-1 text-sm text-muted-foreground">
												{invoice.invoiceStatus ??
													"Status unavailable"}
											</p>
										</div>
									</li>
								))}
							</ul>
						)}
					</section>
				</div>
			)}
		</section>
	);
}

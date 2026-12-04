"use client";

import { use } from "react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { BidSubmissionVault } from "@/components/BidSubmissionVault";
import { toast } from "sonner";
import { useCurrentUser } from "@/store/features/auth/use-current-user";
import {
	useGetTenderByIdQuery,
	useCloseTenderMutation,
} from "@/store/features/tenders/tenders-api";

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
	const { data: detail, isLoading, isError } = useGetTenderByIdQuery(id);
	const tender = detail ?? null;
	const currentUser = useCurrentUser();
	const isOfficer =
		currentUser?.role === "procurement_officer" ||
		currentUser?.role === "admin";

	const [closeTender] = useCloseTenderMutation();

	const handleCloseTender = async () => {
		const toastId = toast.loading("Closing tender...");
		try {
			const result = await closeTender(tender!.id).unwrap();
			toast.success(
				`Tender sealed. Status: ${result.status}`,
				{ id: toastId },
			);
		} catch (error) {
			toast.error(
				error instanceof Error ? error.message : "Failed to close tender.",
				{ id: toastId },
			);
		}
	};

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
				<span className="text-foreground">Tender details</span>
			</nav>
			<header>
				<p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
					Tenders / Details
				</p>
				<h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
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
					<div className="flex items-center gap-2 shrink-0">
						<Link
							href="/tenders"
							className={buttonVariants({ variant: "outline" })}
						>
							&lt; Back to tenders
						</Link>
					</div>
					<div className="rounded-xl border bg-card p-5 sm:p-6">
						<div className="flex flex-wrap items-start justify-between gap-4">
							<div>
								<p className="text-sm text-muted-foreground">
									{tender.referenceNumber}
								</p>
								<h2 className="mt-1 text-xl font-semibold">
									{tender.title}
								</h2>
							</div>
							<div className="flex items-center gap-2">
								<span
									className={`rounded-full px-3 py-1 text-sm font-medium ${
										tender.expired
											? "bg-destructive/10 text-destructive"
											: tender.status.toUpperCase() === "SEALED"
											? "bg-primary/10 text-primary"
											: tender.status.toUpperCase() === "DRAFT"
											? "bg-muted text-muted-foreground"
											: tender.status.toUpperCase() === "PUBLISHED"
											? "bg-primary/10 text-primary"
											: "bg-secondary/10 text-secondary"
									}`}
								>
									{tender.expired ? "Expired" : tender.status}
								</span>
								{tender.status.toUpperCase() === "PUBLISHED" && (
									<Link
										href={`/tenders/${tender.id}/billing`}
										className={buttonVariants({
											variant: "default",
										})}
									>
										View billing
									</Link>
								)}
								{tender.status.toUpperCase() === "PUBLISHED" &&
									isOfficer && !tender.expired && (
										<button
											type="button"
											className={buttonVariants({
												variant: "destructive",
											})}
											onClick={handleCloseTender}
										>
											Close tender
										</button>
									)}
							</div>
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

					{tender.status.toUpperCase() === "PUBLISHED" &&
						!tender.expired && (
							<div className="rounded-xl border bg-card p-5 sm:p-6">
								<h2 className="text-base font-semibold mb-4">
									Bid submissions
								</h2>
								{isOfficer ? (
									<BidSubmissionVault tenderId={tender.id} />
								) : tender.userHasBid ? (
									<div className="space-y-3">
										<div className="rounded-md border border-green/50 bg-green/50 px-3 py-2 text-xs text-green">
											You have already submitted a bid
											for this tender.
										</div>
										<div className="flex flex-wrap items-center gap-2">
												<Link
													href={`/tenders/${tender.id}/bids`}
													className={buttonVariants({
														variant: "default",
													})}
												>
													View my bids
												</Link>
											<Link
												href={`/tenders/${tender.id}/billing`}
												className={buttonVariants({
													variant: "outline",
												})}
											>
												View billing
											</Link>
										</div>
									</div>
								) : (
									<BidSubmissionVault tenderId={tender.id} />
								)}
							</div>
						)}
				</div>
			)}
		</section>
	);
}

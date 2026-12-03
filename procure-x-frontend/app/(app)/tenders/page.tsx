"use client";

import Link from "next/link";
import { toast } from "sonner";

import { buttonVariants } from "@/components/ui/button";
import { normalizeApiError } from "@/lib/api-error";
import {
	useGetTenderAnalyticsQuery,
	usePublishTenderMutation,
} from "@/store/features/tenders/tenders-api";

function formatBudget(value: string) {
	const amount = Number(value);
	return Number.isFinite(amount)
		? `${amount.toLocaleString()} ETB`
		: `${value} ETB`;
}

function formatDate(value: string) {
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function TendersPage() {
	const { data: tenders, isLoading, isError } = useGetTenderAnalyticsQuery();
	const [publishTender, { isLoading: isPublishing }] =
		usePublishTenderMutation();

	const handlePublish = async (tenderId: string) => {
		const toastId = toast.loading("Publishing tender...");
		try {
			const result = await publishTender(tenderId).unwrap();
			toast.success(
				`Tender published. Escrow reference: ${result.escrowRef}`,
				{ id: toastId },
			);
		} catch (error) {
			toast.error(normalizeApiError(error).message, { id: toastId });
		}
	};

	return (
		<section className="w-full space-y-6">
			<header className="flex flex-wrap items-end justify-between gap-4">
				<div>
					<p className="text-sm font-medium text-muted-foreground">
						Planning &amp; tenders
					</p>
					<h1 className="mt-1 text-3xl font-semibold tracking-tight">
						Tenders
					</h1>
					<p className="mt-1 text-muted-foreground">
						Review tender status, deadlines, and bid activity.
					</p>
				</div>
				<Link href="/tenders/create" className={buttonVariants()}>
					New requisition
				</Link>
				<Link
					href="/analytics"
					className={buttonVariants({ variant: "outline" })}
				>
					View analytics
				</Link>
			</header>

			<section className="overflow-hidden rounded-xl border bg-card">
				<div className="flex items-center justify-between gap-4 border-b px-5 py-4">
					<div>
						<h2 className="font-semibold">Tender register</h2>
						<p className="text-sm text-muted-foreground">
							{tenders?.length ?? 0} tenders
						</p>
					</div>
				</div>

				{isLoading && (
					<p className="p-5 text-sm text-muted-foreground">
						Loading tenders...
					</p>
				)}
				{isError && (
					<p role="alert" className="p-5 text-sm text-destructive">
						Could not load tenders.
					</p>
				)}
				{!isLoading && !isError && tenders?.length === 0 && (
					<p className="p-5 text-sm text-muted-foreground">
						No tenders found.
					</p>
				)}

				{tenders && tenders.length > 0 && (
					<ul className="divide-y">
						{tenders.map((tender) => {
							const isDraft =
								tender.tenderStatus.toUpperCase() === "DRAFT";
							const statusClass = isDraft
								? "bg-muted text-muted-foreground"
								: "bg-primary/10 text-primary";

							return (
								<li
									key={tender.tenderId}
									className="flex flex-col gap-4 p-5 xl:flex-row xl:items-center xl:justify-between"
								>
									<div className="min-w-0">
										<div className="flex flex-wrap items-center gap-2">
											<h3 className="font-semibold">
												{tender.tenderTitle}
											</h3>
											<span
												className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusClass}`}
											>
												{tender.tenderStatus}
											</span>
										</div>
										<p className="mt-1 text-sm text-muted-foreground">
											{tender.referenceNumber}
										</p>
									</div>

									<div className="grid gap-3 text-sm sm:grid-cols-3 xl:min-w-[28rem]">
										<div>
											<p className="text-muted-foreground">
												Estimated budget
											</p>
											<p className="mt-1 font-medium">
												{formatBudget(
													tender.estimatedBudget,
												)}
											</p>
										</div>
										<div>
											<p className="text-muted-foreground">
												Closes
											</p>
											<p className="mt-1 font-medium">
												{formatDate(tender.closingAt)}
											</p>
										</div>
										<div>
											<p className="text-muted-foreground">
												Bids
											</p>
											<p className="mt-1 font-medium">
												{tender.totalBids}
											</p>
										</div>
									</div>

									<div className="flex flex-wrap items-center gap-2">
										<Link
											href={`/tenders/${tender.tenderId}`}
											className={buttonVariants({
												variant: "outline",
												size: "sm",
											})}
										>
											Details
										</Link>
										<Link
											href={`/tenders/${tender.tenderId}/billing`}
											className={buttonVariants({
												variant: "outline",
												size: "sm",
											})}
										>
											Billing
										</Link>
										{isDraft && (
											<button
												type="button"
												className={buttonVariants({
													size: "sm",
												})}
												disabled={isPublishing}
												onClick={() =>
													handlePublish(
														tender.tenderId,
													)
												}
											>
												{isPublishing
													? "Publishing..."
													: "Publish"}
											</button>
										)}
									</div>
								</li>
							);
						})}
					</ul>
				)}
			</section>
		</section>
	);
}

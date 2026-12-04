"use client";

import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { useAppSelector } from "@/store/hooks";
import {
	useGetMyBidsQuery,
	useGetTenderAnalyticsQuery,
} from "@/store/features/tenders/tenders-api";

export default function BidsPage() {
	const user = useAppSelector((state) => state.auth.user);
	const hydrated = useAppSelector((state) => state.auth.hydrated);

	const isOfficer =
		user?.role?.toUpperCase() === "PROCUREMENT_OFFICER" ||
		user?.role?.toUpperCase() === "ADMIN";

	const { data: tenders, isLoading, isError } = useGetTenderAnalyticsQuery(
		undefined,
		{ skip: !isOfficer },
	);

	const { data: myBids, isLoading: myBidsLoading } = useGetMyBidsQuery(
		undefined,
		{ skip: isOfficer },
	);

	if (!hydrated) {
		return (
			<p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
				Checking access...
			</p>
		);
	}

	if (!user) {
		return (
			<p
				role="alert"
				className="rounded-xl border bg-card p-5 text-sm text-destructive"
			>
				Your session could not be verified. Please sign in again.
			</p>
		);
	}

	if (isOfficer) {
		return (
			<section className="w-full space-y-6">
				<header>
					<p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
						Procurement
					</p>
					<h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
						Bids overview
					</h1>
					<p className="mt-1.5 text-sm text-muted-foreground sm:text-base">
						Review bid volumes across active tenders.
					</p>
				</header>

				<section className="overflow-hidden rounded-xl border bg-card">
					<div className="border-b px-5 py-4">
						<h2 className="font-semibold">Tender bid activity</h2>
						<p className="text-sm text-muted-foreground">
							Summary data from tender analytics
						</p>
					</div>

					{isLoading && (
						<p className="p-5 text-sm text-muted-foreground">
							Loading bid activity...
						</p>
					)}
					{isError && (
						<p role="alert" className="p-5 text-sm text-destructive">
							Could not load bid activity.
						</p>
					)}
					{!isLoading && !isError && (!tenders || tenders.length === 0) && (
						<p className="p-5 text-sm text-muted-foreground">
							No tender bid activity found.
						</p>
					)}

					{tenders && tenders.length > 0 && (
						<div className="overflow-x-auto">
							<table className="w-full min-w-[36rem] text-left text-sm">
								<thead className="bg-muted/40 text-muted-foreground">
									<tr>
										<th className="px-5 py-3 font-medium">
											Tender reference
										</th>
										<th className="px-5 py-3 font-medium">
											Title
										</th>
										<th className="px-5 py-3 text-right font-medium">
											Bids received
										</th>
										<th className="px-5 py-3 font-medium">
											Status
										</th>
									</tr>
								</thead>
								<tbody className="divide-y">
									{tenders.map((tender) => (
										<tr key={tender.tenderId}>
											<td className="px-5 py-4 font-medium">
												{tender.referenceNumber}
											</td>
											<td className="px-5 py-4">
												{tender.tenderTitle}
											</td>
											<td className="px-5 py-4 text-right tabular-nums">
												{tender.totalBids}
											</td>
											<td className="px-5 py-4">
												<span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
													{tender.tenderStatus}
												</span>
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)}
				</section>
			</section>
		);
	}

	return (
		<section className="mx-auto w-full max-w-3xl space-y-6">
			<header>
				<p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
					My bids
				</p>
				<h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
					My submitted bids
				</h1>
				<p className="mt-1.5 text-sm text-muted-foreground sm:text-base">
					View bids submitted across all tenders.
				</p>
			</header>

			{myBidsLoading && (
				<p className="p-5 text-sm text-muted-foreground">
					Loading bids...
				</p>
			)}
			{!myBidsLoading && (myBids ?? []).length === 0 && (
				<div className="rounded-xl border bg-card p-6 text-center">
					<p className="text-sm text-muted-foreground">
						No bids at all.
					</p>
				</div>
			)}
			{!myBidsLoading && (myBids ?? []).length > 0 && (
				<ul className="space-y-2">
					{(myBids ?? []).map((bid) => (
						<li
							key={bid.id}
							className="flex items-center justify-between gap-4 rounded-lg border bg-background px-4 py-3 cursor-pointer hover:bg-accent transition-colors"
						>
							<Link
								href={`/tenders/${bid.tenderId}`}
								className="flex items-center justify-between gap-4 w-full"
							>
								<div className="min-w-0">
									<p className="truncate font-medium">
										{bid.supplierName ?? "Supplier"}
									</p>
									<p className="mt-1 text-sm text-muted-foreground">
										Tender #{bid.tenderId}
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

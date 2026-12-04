"use client";

import Link from "next/link";

import { useGetVendorsQuery } from "@/store/features/vendoring/vendor-api";
import { useCurrentUser } from "@/store/features/auth/use-current-user";
import { VendorForm } from "@/components/vendor-form";
import { buttonVariants } from "@/components/ui/button";

export default function VendorsPage() {
	const currentUser = useCurrentUser();
	const role = currentUser?.role;
	const isOfficer =
		role === "procurement_officer" || role === "admin";

	const { data: vendors, isLoading, isError } = useGetVendorsQuery();

	if (!isOfficer) {
		return (
			<section className="mx-auto w-full max-w-3xl space-y-6">
				<header>
					<p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
						Marketplace / Partners
					</p>
					<h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
						Not authorized
					</h1>
					<p className="mt-1.5 text-sm text-muted-foreground sm:text-base">
						Only procurement officers and administrators can manage
						vendor records.
					</p>
				</header>
				<div className="rounded-xl border bg-card p-6">
					<Link href="/dashboard" className={buttonVariants()}>
						Back to dashboard
					</Link>
				</div>
			</section>
		);
	}

	return (
		<div className="flex min-h-[calc(100svh-8rem)] w-full min-w-0 flex-col gap-5">
			<header>
				<p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
					Marketplace / Partners
				</p>
				<h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
					Vendors
				</h1>
				<p className="mt-1.5 text-sm text-muted-foreground sm:text-base">
					Manage vendor records and register new partners.
				</p>
			</header>

			<div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(20rem,1fr)]">
				<section className="flex min-h-[26rem] min-w-0 flex-col overflow-hidden rounded-xl border bg-card">
					<div className="flex items-center justify-between gap-4 border-b px-4 py-3 sm:px-5">
						<div>
							<h2 className="font-semibold">Vendor directory</h2>
							<p className="text-sm text-muted-foreground">
								All registered vendors
							</p>
						</div>
						<span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary">
							{vendors?.length ?? 0}
						</span>
					</div>

					{isLoading && (
						<p className="p-5 text-sm text-muted-foreground">
							Loading vendors...
						</p>
					)}
					{isError && (
						<p
							role="alert"
							className="p-5 text-sm text-destructive"
						>
							Could not load vendors.
						</p>
					)}
					{!isLoading && !isError && vendors?.length === 0 && (
						<p className="p-5 text-sm text-muted-foreground">
							No vendors found. Register a vendor using the form.
						</p>
					)}

					{vendors && vendors.length > 0 && (
						<ul className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4 sm:p-5">
							{vendors.map((vendor) => (
								<li
									key={vendor.id}
									className="rounded-lg border bg-background px-4 py-3"
								>
									<p className="truncate font-medium">
										{vendor.name ?? vendor.email}
									</p>
									<div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
										<span>{vendor.email}</span>
										<span>
											{vendor.label === "vendor"
												? "Vendor"
												: "Officer"}
										</span>
									</div>
								</li>
							))}
						</ul>
					)}
				</section>

				<section className="min-w-0 rounded-xl border bg-card p-4 sm:p-5">
					<div className="mb-4">
						<h2 className="font-semibold">Register a vendor</h2>
						<p className="text-sm text-muted-foreground">
							Add an individual or company to your vendor network.
						</p>
					</div>
					<VendorForm />
				</section>
			</div>
		</div>
	);
}

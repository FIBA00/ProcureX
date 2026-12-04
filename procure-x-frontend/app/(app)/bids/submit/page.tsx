"use client";

export default function BidsSubmitPage() {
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
					View bids from individual tender details pages.
				</p>
			</header>

			<div className="rounded-xl border bg-card p-6 text-center">
				<p className="text-sm text-muted-foreground">
					No bids at all.
				</p>
			</div>
		</section>
	);
}

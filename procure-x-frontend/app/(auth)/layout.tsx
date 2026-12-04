import { Suspense } from "react";

export default function AuthLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return (
		<main className="relative flex min-h-svh w-full items-center justify-center overflow-hidden bg-background px-4 py-10 sm:px-6">
			<div
				aria-hidden="true"
				className="pointer-events-none absolute -left-32 top-12 size-80 rounded-full bg-primary/10 blur-3xl motion-safe:animate-pulse"
			/>
			<div
				aria-hidden="true"
				className="pointer-events-none absolute -bottom-40 -right-32 size-96 rounded-full bg-accent/70 blur-3xl"
			/>

			<div className="relative grid w-full max-w-6xl items-center gap-8 md:grid-cols-[minmax(0,1fr)_minmax(24rem,28rem)] md:gap-12 lg:gap-20">
				<section className="mx-auto w-full max-w-md text-center md:mx-0 md:text-left motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-4 motion-safe:duration-700">
					<div
						aria-label="ProcureX"
						className="mx-auto flex size-20 items-center justify-center rounded-2xl bg-primary text-4xl font-bold tracking-tight text-primary-foreground shadow-lg md:mx-0"
					>
						Px
					</div>
					<p className="mt-5 text-lg font-semibold tracking-tight text-foreground">
						Procurement, made simpler.
					</p>
					<p className="mt-2 text-sm leading-6 text-muted-foreground">
						Tenders, bids, and vendor relationships in one clear
						workspace.
					</p>
				</section>

				<div className="w-full motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-4 motion-safe:duration-700">
					<Suspense
						fallback={
							<p className="p-6 text-center text-muted-foreground">
								Loading...
							</p>
						}
					>
						{children}
					</Suspense>
				</div>
			</div>
		</main>
	);
}

export default function About() {
	return (
		<main className="min-h-screen bg-background text-foreground">
			<section className="mx-auto max-w-6xl px-6 py-24 lg:px-8">
				<div className="max-w-3xl">
					<p className="mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-primary">
						About us
					</p>
					<h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
						Thoughtful products for everyday life.
					</h1>
					<p className="mt-6 text-lg leading-8 text-muted-foreground">
						ProcureX makes procurement easier to navigate. We bring
						opportunities, proposals, and vendor relationships
						together in one dependable workspace.
					</p>
				</div>

				<div className="mt-16 grid gap-8 border-t border-border pt-10 sm:grid-cols-3">
					<div>
						<h2 className="text-xl font-semibold">
							Curated with care
						</h2>
						<p className="mt-3 leading-7 text-muted-foreground">
							A focused workflow that keeps the important details
							visible.
						</p>
					</div>
					<div>
						<h2 className="text-xl font-semibold">Made to last</h2>
						<p className="mt-3 leading-7 text-muted-foreground">
							Clear tools help teams move from idea to decision
							with confidence.
						</p>
					</div>
					<div>
						<h2 className="text-xl font-semibold">Here to help</h2>
						<p className="mt-3 leading-7 text-muted-foreground">
							Every screen is designed to make the next step feel
							straightforward.
						</p>
					</div>
				</div>
			</section>
		</main>
	);
}

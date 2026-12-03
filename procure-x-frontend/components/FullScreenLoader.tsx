import { Spinner } from "@/components/ui/spinner";

export function FullScreenLoader({ label = "Loading..." }: { label?: string }) {
	return (
		<div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background/80 backdrop-blur-sm">
			<div className="flex flex-col items-center gap-3">
				<Spinner className="size-10 text-primary" />
				<p className="text-sm font-medium text-muted-foreground animate-pulse">
					{label}
				</p>
			</div>
		</div>
	);
}

import { Skeleton } from "@/components/ui/skeleton";

export function DashboardSkeleton() {
	return (
		<div className="space-y-6 p-6">
			{/* Page Header Skeleton */}
			<div className="space-y-2">
				<Skeleton className="h-8 w-64" />
				<Skeleton className="h-4 w-96" />
			</div>

			{/* Top Stat Cards Skeleton */}
			<div className="grid gap-4 md:grid-cols-3">
				<Skeleton className="h-32 rounded-xl" />
				<Skeleton className="h-32 rounded-xl" />
				<Skeleton className="h-32 rounded-xl" />
			</div>

			{/* Main Content Area Skeleton */}
			<Skeleton className="h-[350px] w-full rounded-xl" />
		</div>
	);
}

"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, BellDot, Check, Clock, FileText, Gavel } from "lucide-react";
import { formatDistanceToNow, parseISO } from "date-fns";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetFooter,
	SheetHeader,
	SheetTitle,
	SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetNotificationsQuery } from "@/store/features/notifications/notifications-api";
import type {
	NotificationItem as Notification,
	NotificationType,
} from "@/store/features/notifications/notifications-api";

const LAST_SEEN_KEY = "procurex.notifications.lastSeen";

function readLastSeen(): number {
	if (typeof window === "undefined") {
		return 0;
	}
	const stored = window.localStorage.getItem(LAST_SEEN_KEY);
	const parsed = stored ? Number.parseInt(stored, 10) : 0;
	return Number.isFinite(parsed) ? parsed : 0;
}

function iconFor(type: NotificationType) {
	return type === "bid.sealed" ? (
		<Gavel className="size-4 text-emerald-600" />
	) : (
		<FileText className="size-4 text-blue-600" />
	);
}

function NotificationRow({ notification }: { notification: Notification }) {
	return (
		<Link
			href={`/tenders/${notification.tenderId}`}
			className="flex items-start gap-3 rounded-md p-3 transition-colors hover:bg-muted/50 cursor-pointer"
		>
			<div className="mt-0.5 shrink-0">{iconFor(notification.type)}</div>
			<div className="min-w-0 flex-1">
				<p className="text-sm font-medium text-foreground">
					{notification.title}
				</p>
				<p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
					{notification.message}
				</p>
				<div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
					<Clock className="size-3" />
					<span>
						{formatDistanceToNow(parseISO(notification.createdAt), {
							addSuffix: true,
						})}
					</span>
					{notification.submissionHash && (
						<>
							<Separator orientation="vertical" className="h-3" />
							<span className="truncate">
								Receipt:{" "}
								{notification.submissionHash.slice(0, 12)}…
							</span>
						</>
					)}
				</div>
			</div>
		</Link>
	);
}

function NotificationSkeleton() {
	return (
		<div className="flex items-start gap-3 p-3">
			<Skeleton className="mt-0.5 size-4 rounded" />
			<div className="flex-1 space-y-2">
				<Skeleton className="h-4 w-3/4 rounded" />
				<Skeleton className="h-4 w-full rounded" />
				<Skeleton className="h-3 w-1/2 rounded" />
			</div>
		</div>
	);
}

export function NotificationBell() {
	const [open, setOpen] = React.useState(false);
	const [lastSeen, setLastSeen] = React.useState(readLastSeen);

	// Keep the badge fresh even while the panel is closed. The SSE listener
	// also invalidates this tag as soon as a worker emits an event.
	const { data, isLoading, isError, refetch } = useGetNotificationsQuery(
		undefined,
		{ pollingInterval: 30000 },
	);

	const notifications = React.useMemo(
		() =>
			[...(data ?? [])].sort(
				(a, b) =>
					Date.parse(b.createdAt) - Date.parse(a.createdAt),
			),
		[data],
	);

	const unreadCount = notifications.filter(
		(item) => Date.parse(item.createdAt) > lastSeen,
	).length;

	const markAllAsRead = () => {
		const now = Date.now();
		window.localStorage.setItem(LAST_SEEN_KEY, String(now));
		setLastSeen(now);
	};

	const handleOpenChange = (nextOpen: boolean) => {
		setOpen(nextOpen);
		if (nextOpen) {
			void refetch();
		}
	};

	return (
		<Sheet open={open} onOpenChange={handleOpenChange}>
			<SheetTrigger
				render={
					<Button
						variant="ghost"
						size="icon"
						className="relative"
						aria-label={
							unreadCount > 0
								? `Notifications (${unreadCount} unread)`
								: "Notifications"
						}
					/>
				}
			>
				{unreadCount > 0 ? (
					<BellDot className="size-5 text-primary" />
				) : (
					<Bell className="size-5" />
				)}
				{unreadCount > 0 && (
					<span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground">
						{unreadCount > 9 ? "9+" : unreadCount}
					</span>
				)}
			</SheetTrigger>

			<SheetContent side="right" className="w-full sm:max-w-sm">
				<SheetHeader>
					<SheetTitle>Notifications</SheetTitle>
					<SheetDescription>
						{notifications.length > 0
							? `${notifications.length} ${
									notifications.length === 1
										? "event"
										: "events"
								} from the procurement workers`
							: "Events from the procurement workers"}
					</SheetDescription>
				</SheetHeader>

				<Separator />

				<div className="flex-1 overflow-y-auto p-1.5">
					{isLoading ? (
						<>
							<NotificationSkeleton />
							<NotificationSkeleton />
							<NotificationSkeleton />
						</>
					) : isError ? (
						<div className="flex flex-col items-center justify-center gap-3 px-4 py-10 text-center">
							<p className="text-sm text-muted-foreground">
								Could not load notifications.
							</p>
							<Button
								variant="outline"
								size="sm"
								onClick={() => refetch()}
							>
								Try again
							</Button>
						</div>
					) : notifications.length > 0 ? (
						<div className="space-y-0.5">
							{notifications.map((notification) => (
								<NotificationRow
									key={notification.id}
									notification={notification}
								/>
							))}
						</div>
					) : (
						<div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
							<Bell className="size-8 text-muted-foreground/50" />
							<p className="text-sm text-muted-foreground">
								No notifications yet
							</p>
						</div>
					)}
				</div>

				{notifications.length > 0 && (
					<SheetFooter>
						<Button
							variant="outline"
							className="w-full"
							onClick={markAllAsRead}
							disabled={unreadCount === 0}
						>
							<Check className="size-4" />
							Mark all as read
						</Button>
					</SheetFooter>
				)}
			</SheetContent>
		</Sheet>
	);
}

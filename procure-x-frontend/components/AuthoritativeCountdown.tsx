"use client";

import { useEffect, useState } from "react";

interface AuthoritativeCountdownProps {
	serverTimestamp: string;
	closingAt: string;
}

function getInitialSeconds(serverTimestamp: string, closingAt: string) {
	const serverTime = Date.parse(serverTimestamp);
	const closingTime = Date.parse(closingAt);

	if (!Number.isFinite(serverTime) || !Number.isFinite(closingTime)) {
		return null;
	}

	return Math.max(0, Math.ceil((closingTime - serverTime) / 1000));
}

function formatDuration(totalSeconds: number) {
	const days = Math.floor(totalSeconds / 86_400);
	const hours = Math.floor((totalSeconds % 86_400) / 3_600);
	const minutes = Math.floor((totalSeconds % 3_600) / 60);
	const seconds = totalSeconds % 60;

	return days > 0
		? `${days}d ${hours}h ${minutes}m ${seconds}s`
		: `${hours}h ${minutes}m ${seconds}s`;
}

export function AuthoritativeCountdown({
	serverTimestamp,
	closingAt,
}: AuthoritativeCountdownProps) {
	const targetKey = `${serverTimestamp}:${closingAt}`;
	const initialSeconds = getInitialSeconds(serverTimestamp, closingAt);
	const [clock, setClock] = useState({
		targetKey,
		elapsedSeconds: 0,
	});

	useEffect(() => {
		if (initialSeconds === null) {
			return;
		}

		const startedAt = performance.now();
		const intervalId = window.setInterval(() => {
			setClock({
				targetKey,
				elapsedSeconds: Math.floor(
					(performance.now() - startedAt) / 1000,
				),
			});
		}, 1000);
		return () => window.clearInterval(intervalId);
	}, [initialSeconds, targetKey]);

	const elapsedSeconds =
		clock.targetKey === targetKey ? clock.elapsedSeconds : 0;
	const secondsRemaining =
		initialSeconds === null
			? null
			: Math.max(0, initialSeconds - elapsedSeconds);

	return (
		<div className="rounded-lg border bg-background px-4 py-3">
			<p className="text-sm text-muted-foreground">Time remaining</p>
			<p
				className="mt-1 font-semibold tabular-nums"
				aria-live="off"
				suppressHydrationWarning
			>
				{secondsRemaining === null
					? "Deadline unavailable"
					: secondsRemaining === 0
						? "Bidding closed"
						: formatDuration(secondsRemaining)}
			</p>
		</div>
	);
}

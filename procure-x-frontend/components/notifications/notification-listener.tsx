"use client";

import { useEffect } from "react";
import { toast } from "sonner";

import { useAppSelector } from "@/store/hooks";

interface NotificationPayload {
	title: string;
	message: string;
	submissionHash?: string;
}

const apiBaseUrl = (
	process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1"
).replace(/\/$/, "");

export function NotificationListener() {
	const token = useAppSelector((state) => state.auth.token);

	useEffect(() => {
		if (!token) {
			return;
		}

		const stream = new EventSource(`${apiBaseUrl}/notifications/stream`, {
			withCredentials: true,
		});

		const notify = (event: Event) => {
			try {
				const payload = JSON.parse(
					(event as MessageEvent<string>).data,
				) as NotificationPayload;
				if (
					typeof payload.title !== "string" ||
					typeof payload.message !== "string"
				) {
					throw new Error("Invalid notification payload");
				}

				if (event.type === "bid.sealed") {
					toast.success(payload.title, {
						description: payload.submissionHash
							? `${payload.message} Receipt: ${payload.submissionHash.slice(0, 12)}…`
							: payload.message,
					});
					return;
				}

				toast.info(payload.title, { description: payload.message });
			} catch (error) {
				console.error("Could not display notification event", error);
			}
		};

		stream.addEventListener("tender.published", notify);
		stream.addEventListener("bid.sealed", notify);

		return () => {
			stream.close();
		};
	}, [token]);

	return null;
}

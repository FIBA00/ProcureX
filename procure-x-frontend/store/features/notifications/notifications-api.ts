import { api } from "@/store/base-api";

export type NotificationType = "tender.published" | "bid.sealed";

export interface NotificationItem {
	id: string;
	type: NotificationType;
	title: string;
	message: string;
	tenderId: string;
	bidId?: string;
	submissionHash?: string;
	createdAt: string;
}

export const notificationsApi = api.injectEndpoints({
	endpoints: (builder) => ({
		getNotifications: builder.query<NotificationItem[], void>({
			query: () => "/notifications",
			providesTags: ["Notifications"],
		}),
	}),
});

export const { useGetNotificationsQuery } = notificationsApi;
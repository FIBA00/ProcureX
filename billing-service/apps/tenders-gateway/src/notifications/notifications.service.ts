import { randomUUID } from 'crypto';

import { Injectable, OnModuleDestroy } from '@nestjs/common';
import type { MessageEvent } from '@nestjs/common';
import { filter, map, Observable, Subject } from 'rxjs';

export type NotificationType = 'tender.published' | 'bid.sealed';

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

type NotificationInput = Omit<NotificationItem, 'id' | 'createdAt'>;

interface NotificationEnvelope {
	recipientId?: string;
	data: NotificationItem;
}

@Injectable()
export class NotificationsService implements OnModuleDestroy {
	private readonly events = new Subject<NotificationEnvelope>();
	// Bounded in-memory history so the bell can show what was emitted while
	// the user was offline. Newest first.
	private readonly history: NotificationEnvelope[] = [];
	private readonly maxHistory = 100;

	publish(eventType: string, payload: Record<string, unknown>): void {
		if (eventType === 'tender.published') {
			if (
				typeof payload.tenderId !== 'string' ||
				typeof payload.referenceNumber !== 'string'
			) {
				throw new Error(
					'Invalid tender.published notification payload',
				);
			}

			this.record(undefined, {
				type: 'tender.published',
				title: 'Tender published',
				message: `${payload.referenceNumber} is now published.`,
				tenderId: payload.tenderId,
			});
			return;
		}

		if (eventType === 'bid.sealed') {
			if (
				typeof payload.tenderId !== 'string' ||
				typeof payload.bidId !== 'string' ||
				typeof payload.supplierId !== 'string' ||
				typeof payload.submissionHash !== 'string'
			) {
				throw new Error('Invalid bid.sealed notification payload');
			}

			this.record(payload.supplierId, {
				type: 'bid.sealed',
				title: 'Bid sealed',
				message: 'Your bid was sealed successfully.',
				tenderId: payload.tenderId,
				bidId: payload.bidId,
				submissionHash: payload.submissionHash,
			});
		}
	}

	listForUser(userId: string): NotificationItem[] {
		return this.history
			.filter(
				(entry) =>
					entry.recipientId === undefined ||
					entry.recipientId === userId,
			)
			.slice(0, 50)
			.map((entry) => entry.data);
	}

	streamForUser(userId: string): Observable<MessageEvent> {
		return this.events.pipe(
			filter(
				(event) =>
					event.recipientId === undefined ||
					event.recipientId === userId,
			),
			map((event) => ({
				type: event.data.type,
				data: event.data,
			})),
		);
	}

	onModuleDestroy(): void {
		this.events.complete();
	}

	private record(recipientId: string | undefined, data: NotificationInput) {
		const notification: NotificationItem = {
			...data,
			id: randomUUID(),
			createdAt: new Date().toISOString(),
		};
		const envelope: NotificationEnvelope = { recipientId, data: notification };

		this.history.unshift(envelope);
		if (this.history.length > this.maxHistory) {
			this.history.length = this.maxHistory;
		}

		this.events.next(envelope);
	}
}

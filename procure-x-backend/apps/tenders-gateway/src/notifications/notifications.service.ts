import { Injectable, OnModuleDestroy } from '@nestjs/common';
import type { MessageEvent } from '@nestjs/common';
import { filter, map, Observable, Subject } from 'rxjs';

interface NotificationData {
	type: 'tender.published' | 'bid.sealed';
	title: string;
	message: string;
	tenderId: string;
	bidId?: string;
	submissionHash?: string;
}

interface NotificationEnvelope {
	recipientId?: string;
	data: NotificationData;
}

@Injectable()
export class NotificationsService implements OnModuleDestroy {
	private readonly events = new Subject<NotificationEnvelope>();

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

			this.events.next({
				data: {
					type: 'tender.published',
					title: 'Tender published',
					message: `${payload.referenceNumber} is now published.`,
					tenderId: payload.tenderId,
				},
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

			this.events.next({
				recipientId: payload.supplierId,
				data: {
					type: 'bid.sealed',
					title: 'Bid sealed',
					message: 'Your bid was sealed successfully.',
					tenderId: payload.tenderId,
					bidId: payload.bidId,
					submissionHash: payload.submissionHash,
				},
			});
		}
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
}

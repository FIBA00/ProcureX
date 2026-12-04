import { Command } from '@nestjs/cqrs';

import { TenderStatus } from '../../entities/tender.entity.js';

// 1. Create Tender (Starts in DRAFT state)
export class CreateTenderCommand extends Command<{
	id: string;
	referenceNumber: string;
}> {
	constructor(
		public readonly title: string,
		public readonly referenceNumber: string,
		public readonly estimatedBudget: string,
		public readonly closingAt: Date,
		public readonly officeId: string,
	) {
		super();
	}
}

// 2. Publish Tender (Triggers RPC check + Transitions FSM DRAFT -> PUBLISHED)
export class PublisherTenderCommand extends Command<{
	id: string;
	status: string;
	escrowRef: string;
}> {
	constructor(
		public readonly tenderId: string,
		public readonly officerId: string,
	) {
		super();
	}
}

// 3. Seal Bid (Two-Envelope Submission: Technical + Encrypted Financial Bid)
export class SealBidCommand extends Command<{
	bidId: string;
	submisssionHash: string;
	sealedAt: Date;
}> {
	constructor(
		public readonly tenderId: string,
		public readonly supplierId: string,
		public readonly s3DocumentKey: string,
		public readonly sha256Checksum: string,
		public readonly encryptedFinancialPayload: string,
	) {
		super();
	}
}

// 4. Close Tender (Officer seals the tender: PUBLISHED -> SEALED,
//   no more bids accepted after this point)
export class CloseTenderCommand extends Command<{
	tenderId: string;
	status: TenderStatus.Sealed;
	sealedBy: string;
	sealedAt: Date;
}> {
	constructor(
		public readonly tenderId: string,
		public readonly officerId: string,
	) {
		super();
	}
}

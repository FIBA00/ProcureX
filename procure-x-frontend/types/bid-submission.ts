export type BidSubmissionResponse = {
	id: string;
	tenderId: string;
	supplierId: string;
	supplierName: string | null;
	supplierEmail: string | null;
	status: string;
	sealedAt: string;
	submissionHash: string;
	technicalScore: string | null;
	decryptedAmount: string | null;
	hasTechnicalDocument: boolean;
};

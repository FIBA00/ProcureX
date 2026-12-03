import { api } from "@/store/base-api";

export interface PresignedUrlRequest {
	tenderId: string;
	filename: string;
	contentType: string;
	filesize: number;
}

export interface PresignedUrlResponse {
	uploadUrl: string;
	fileKey: string;
	expiresInSeconds: number;
}

export interface SealBidRequest {
	tenderId: string;
	s3Key: string;
	checksum: string;
	encryptedFinancial: string;
}

export interface SealBidResponse {
	bidId: string;
	submisssionHash: string;
	sealedAt: string;
}

export interface CreateTenderRequest {
	title: string;
	referenceNumber: string;
	estimatedBudget: string;
	closingAt: string;
	officeId: string;
}

export interface CreateTenderResponse {
	id: string;
	referenceNumber: string;
}

export interface TenderAnalyticsItem {
	tenderId: string;
	tenderTitle: string;
	referenceNumber: string;
	estimatedBudget: string;
	tenderStatus: string;
	closingAt: string;
	totalBids: number;
	createdAt: string;
}

export interface TenderBillingRecord {
	tenderId: string;
	referenceNumber: string;
	tenderTitle: string;
	estimatedBudget: string;
	invoiceId: string | null;
	invoiceAmount: string | null;
	invoiceStatus: string | null;
	paidAt: string | null;
}

export const tendersApi = api.injectEndpoints({
	endpoints: (builder) => ({
		createTender: builder.mutation<
			CreateTenderResponse,
			CreateTenderRequest
		>({
			query: (body) => ({
				url: "/tenders",
				method: "POST",
				body,
			}),
			invalidatesTags: ["Tenders", "Analytics"],
		}),

		// 1. CQRS read: Pre-computed Materialized view
		getTenderAnalytics: builder.query<TenderAnalyticsItem[], string | void>(
			{
				query: (status) =>
					status
						? `/tenders/analytics?status=${status}`
						: "/tenders/analytics",
				providesTags: ["Analytics"],
			},
		),

		//  2. CQRS write: Publish tender (Trigger RPC Escrow check)
		publishTender: builder.mutation<
			{ id: string; status: string; escrowRef: string },
			string
		>({
			query: (tenderId) => ({
				url: `tenders/${tenderId}/publish`,
				method: "POST",
			}),
			invalidatesTags: ["Tenders", "Analytics"],
		}),

		// 3. S3 Signer: Request temporary Pre-sgined PUT URl
		getPresignedUrl: builder.mutation<
			PresignedUrlResponse,
			PresignedUrlRequest
		>({
			query: ({ tenderId, ...body }) => ({
				url: `/tenders/${tenderId}/documents/presigned-url`,
				method: "POST",
				body,
			}),
		}),

		// 4. CQRS write: seal two-envelope bid (Trigger RPC Escrow check)
		sealBid: builder.mutation<SealBidResponse, SealBidRequest>({
			query: ({ tenderId, ...body }) => ({
				url: `/tenders/${tenderId}/bids/seal`,
				method: "POST",
				body,
			}),
			invalidatesTags: ["Bids", "Analytics"],
		}),

		// 5. Database Federation: Cross-DB join with billing_db over FDW
		getTenderBilling: builder.query<TenderBillingRecord[], string>({
			query: (tenderId: string) => `/tenders/${tenderId}/billing`,
			providesTags: ["Billing"],
		}),
	}),
});

export const {
	useCreateTenderMutation,
	useGetTenderAnalyticsQuery,
	usePublishTenderMutation,
	useGetPresignedUrlMutation,
	useSealBidMutation,
	useGetTenderBillingQuery,
} = tendersApi;

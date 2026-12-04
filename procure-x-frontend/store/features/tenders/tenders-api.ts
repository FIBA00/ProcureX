import { api } from "@/store/base-api";
import type { BidSubmissionResponse } from "@/types/bid-submission";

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
}

export interface CreateTenderResponse {
	id: string;
	referenceNumber: string;
}

export interface TenderListItem {
	id: string;
	title: string;
	referenceNumber: string;
	estimatedBudget: string;
	status: string;
	closingAt: string;
	expired: boolean;
	procurementOfficerId: string;
	totalBids: number;
	userHasBid: boolean;
	createdAt: string;
}

export interface PaginatedTendersResponse {
	items: TenderListItem[];
	meta: {
		page: number;
		size: number;
		total: number;
		totalPages: number;
	};
}

export interface TenderDetail {
	id: string;
	title: string;
	referenceNumber: string;
	estimatedBudget: string;
	status: string;
	closingAt: string;
	expired: boolean;
	procurementOfficerId: string;
	totalBids: number;
	userHasBid: boolean;
	createdAt: string;
	updatedAt: string;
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

		// Live tender register. Unlike the analytics materialized view this
		// reads the source table, so a tender appears immediately after create.
		getTenders: builder.query<
			PaginatedTendersResponse,
			{ status?: string; page?: number; size?: number } | void
		>({
			query: ({ status, page = 1, size = 10 } = {}) => {
				const params = new URLSearchParams();
				if (status) params.set("status", status);
				params.set("page", String(page));
				params.set("size", String(size));
				return `/tenders?${params.toString()}`;
			},
			providesTags: ["Tenders"],
		}),

		// Fetch a single tender by ID (source-of-truth read) for the details pane.
		getTenderById: builder.query<TenderDetail, string>({
			query: (tenderId) => `/tenders/${tenderId}`,
			providesTags: (result, error, tenderId) => [
				{ type: "Tenders", id: tenderId },
			],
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
			invalidatesTags: ["Bids", "Analytics", { type: "Tenders" }],
		}),

		// 5. Database Federation: Cross-DB join with billing_db over FDW
		getTenderBilling: builder.query<TenderBillingRecord[], string>({
			query: (tenderId: string) => `/tenders/${tenderId}/billing`,
			providesTags: ["Billing"],
		}),

		// 6. List bid submissions for a tender. Suppliers only see their own bids.
		getTenderBids: builder.query<
			BidSubmissionResponse[],
			string
		>({
			query: (tenderId) => `/tenders/${tenderId}/bids/submission`,
			providesTags: (result, error, tenderId) => [
				{ type: "Bids", id: tenderId },
			],
		}),

		// 7. Officer closes/seals the tender (PUBLISHED -> SEALED).
		closeTender: builder.mutation<
			{ tenderId: string; status: string },
			string
		>({
			query: (tenderId) => ({
				url: `tenders/${tenderId}/close`,
				method: "POST",
			}),
			invalidatesTags: ["Tenders"],
		}),

		// 8. List all bid submissions for the current user (across all tenders).
		getMyBids: builder.query<BidSubmissionResponse[], void>({
			query: () => "/tenders/bids/submission",
			providesTags: ["MyBids"],
		}),
	}),
});

export const {
	useCreateTenderMutation,
	useGetTendersQuery,
	useGetTenderByIdQuery,
	useGetTenderAnalyticsQuery,
	usePublishTenderMutation,
	useGetPresignedUrlMutation,
	useSealBidMutation,
	useGetTenderBillingQuery,
	useGetTenderBidsQuery,
	useCloseTenderMutation,
	useGetMyBidsQuery,
} = tendersApi;

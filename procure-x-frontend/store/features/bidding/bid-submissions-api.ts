import { api } from "@/store/base-api";
import type { BidSubmissionResponse } from "@/types/bid-submission";
import type { BidSubmissionValues } from "@/schemas/bid-submission.schema";

export const bidSubmissionApi = api.injectEndpoints({
	endpoints: (build) => ({
		getBidSubmissions: build.query<BidSubmissionResponse[], void>({
			query: () => ({ url: "/bid-submissions", method: "GET" }),
			providesTags: ["Bid"],
		}),

		createBidSubmission: build.mutation<
			BidSubmissionResponse,
			BidSubmissionValues
		>({
			query: (body) => ({
				url: "/bid-submissions",
				method: "POST",
				body,
			}),
			invalidatesTags: ["Bid"],
		}),
	}),
});

export const { useGetBidSubmissionsQuery, useCreateBidSubmissionMutation } =
	bidSubmissionApi;

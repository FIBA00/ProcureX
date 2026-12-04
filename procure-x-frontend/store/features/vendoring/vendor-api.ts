import { api } from "@/store/base-api";
import { VendorSubmissionResponse } from "@/types/vendor";
import { VendorFormValues } from "@/schemas/vendor.schema";

export const vendorApi = api.injectEndpoints({
	endpoints: (build) => ({
		getVendors: build.query<VendorSubmissionResponse[], void>({
			query: () => ({ url: "/vendors", method: "GET" }),
			providesTags: ["Vendor"],
		}),
		createVendor: build.mutation<
			VendorSubmissionResponse,
			VendorFormValues
		>({
			query: (body) => ({
				url: "/vendors",
				method: "POST",
				body,
			}),
			invalidatesTags: ["Vendor"],
		}),
	}),
});

export const { useGetVendorsQuery, useCreateVendorMutation } = vendorApi;

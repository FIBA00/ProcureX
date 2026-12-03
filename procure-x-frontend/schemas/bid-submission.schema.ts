import { z } from "zod";

// client side rules for instant feedback. the backend rechecks everything
export const bidSubmissionSchema = z.object({
	tenderReference: z
		.number()
		.int()
		.positive("Tender reference must be a positive integer"),
	companyName: z
		.string()
		.trim()
		.min(2, "Company name must be at least 2 characters.")
		.max(120, "Company name must be at most 120 characters."),
	bidAmount: z.number().positive("Bid amount must be a positive number"),
});

export type BidSubmissionValues = z.infer<typeof bidSubmissionSchema>;

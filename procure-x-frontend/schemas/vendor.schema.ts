import { z } from "zod";

const commonVendorFields = {
	taxIdentificationNumber: z
		.string()
		.trim()
		.regex(/^\d{10}$/, "Enter exactly 10 digits"),
	email: z.email("Enter a valid email address"),
	phoneNumber: z
		.e164("Enter a valid phone number")
		.min(10, "Enter a valid phone number")
		.max(13, "Enter a valid phone number"),
};

export const vendorSchema = z.discriminatedUnion("vendorType", [
	z.object({
		vendorType: z.literal("INDIVIDUAL"),
		fullName: z
			.string()
			.trim()
			.min(2, "Enter at least 2 characters")
			.max(120, "Enter at most 120 characters"),
		legalCompanyName: z.string().trim().optional(),
		...commonVendorFields,
	}),
	z.object({
		vendorType: z.literal("COMPANY"),
		fullName: z.string().trim().optional(),
		legalCompanyName: z
			.string()
			.trim()
			.min(2, "Enter at least 2 characters")
			.max(120, "Enter at most 120 characters"),
		...commonVendorFields,
	}),
]);

export type VendorFormValues = z.infer<typeof vendorSchema>;

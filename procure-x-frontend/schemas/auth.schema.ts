import { z } from "zod";

export const loginSchema = z.object({
	email: z.email("Enter a valid email address"),
	password: z.string().min(8, "Enter at least 8 characters").max(72),
});

export const registerSchema = z
	.object({
		legalName: z.string().trim().min(5, "Enter at least 5 characters"),
		email: z.email("Enter a valid email address"),
		password: z.string().min(8, "Enter at least 8 characters").max(72),
		confirmPassword: z
			.string()
			.min(8, "Enter at least 8 characters")
			.max(72),
	})
	.refine((data) => data.password === data.confirmPassword, {
		message: "Passwords do not match",
		path: ["confirmPassword"],
	});
export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;

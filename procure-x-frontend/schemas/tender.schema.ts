import { z } from "zod";

export const createTenderSchema = z
	.object({
		title: z.string().trim().min(3, "Enter at least 3 characters."),
		referenceNumber: z
			.string()
			.trim()
			.min(1, "Enter a requisition reference."),
		estimatedBudget: z
			.number()
			.positive("Enter a budget greater than zero."),
		closingAt: z.string().min(1, "Choose a closing date and time."),
		officeId: z.string().trim().min(1, "Enter the procurement office ID."),
	})
	.superRefine(({ closingAt }, context) => {
		const closingTime = Date.parse(closingAt);
		if (!Number.isFinite(closingTime)) {
			context.addIssue({
				code: "custom",
				path: ["closingAt"],
				message: "Choose a valid closing date and time.",
			});
		} else if (closingTime <= Date.now()) {
			context.addIssue({
				code: "custom",
				path: ["closingAt"],
				message: "The closing date must be in the future.",
			});
		}
	});

export type CreateTenderValues = z.infer<typeof createTenderSchema>;

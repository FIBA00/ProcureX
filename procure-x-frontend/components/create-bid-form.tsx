"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCreateBidSubmissionMutation } from "@/store/features/bidding/bid-submissions-api";
import {
	bidSubmissionSchema,
	type BidSubmissionValues,
} from "@/schemas/bid-submission.schema";
import { handleSubmitError } from "@/lib/handle-submit-error";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface CreateBidFormProps {
	onSuccess?: () => void;
	onCancel?: () => void;
}

export function CreateBidForm({ onSuccess, onCancel }: CreateBidFormProps) {
	const [createBidSubmission] = useCreateBidSubmissionMutation();
	const {
		handleSubmit,
		register,
		formState: { errors, isSubmitting },
		reset,
		setError,
	} = useForm<BidSubmissionValues>({
		resolver: zodResolver(bidSubmissionSchema),
		defaultValues: {
			tenderReference: 0,
			companyName: "",
			bidAmount: 0,
		},
	});

	const onSubmit = async (values: BidSubmissionValues) => {
		try {
			await createBidSubmission(values).unwrap();
			toast.success("Bid submitted successfully");
			reset();
			onSuccess?.();
		} catch (error) {
			handleSubmitError(error, { setError });
		}
	};

	return (
		<div className="mx-auto w-full max-w-2xl text-card-foreground">
			<form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
				{/* Tender Reference Number */}
				<div>
					<label className="mb-1.5 block text-sm font-medium text-card-foreground">
						Tender reference number
					</label>
					<Input
						type="number"
						{...register("tenderReference", {
							valueAsNumber: true,
						})}
					/>
					{errors.tenderReference && (
						<p className="mt-1.5 text-sm text-destructive">
							{errors.tenderReference.message}
						</p>
					)}
				</div>

				{/* Company Name */}
				<div>
					<label className="mb-1.5 block text-sm font-medium text-card-foreground">
						Company name
					</label>
					<Input
						{...register("companyName")}
						placeholder="Enter company name"
					/>
					{errors.companyName && (
						<p className="mt-1.5 text-sm text-destructive">
							{errors.companyName.message}
						</p>
					)}
				</div>

				{/* Bid Amount */}
				<div>
					<label className="mb-1.5 block text-sm font-medium text-card-foreground">
						Bid amount
					</label>
					<Input
						type="number"
						{...register("bidAmount", { valueAsNumber: true })}
					/>
					{errors.bidAmount && (
						<p className="mt-1.5 text-sm text-destructive">
							{errors.bidAmount.message}
						</p>
					)}
				</div>

				{errors.root && (
					<p className="rounded-md border border-destructive/20 bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
						{errors.root.message}
					</p>
				)}

				<div className="flex items-center justify-end gap-3 pt-2">
					{onCancel && (
						<Button
							type="button"
							variant="outline"
							onClick={onCancel}
						>
							Cancel
						</Button>
					)}
					<Button type="submit" disabled={isSubmitting}>
						{isSubmitting ? "Submitting..." : "Submit bid"}
					</Button>
				</div>
			</form>
		</div>
	);
}

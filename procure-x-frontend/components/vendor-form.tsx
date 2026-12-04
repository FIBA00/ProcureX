"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { useCurrentUser } from "@/store/features/auth/use-current-user";
import {
	Field,
	FieldError,
	FieldLabel,
	FieldLegend,
	FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

import { handleSubmitError } from "@/lib/handle-submit-error";
import { useCreateVendorMutation } from "@/store/features/vendoring/vendor-api";
import { vendorSchema, VendorFormValues } from "@/schemas/vendor.schema";

interface VendorFormProps {
	onSuccess?: () => void;
	onCancel?: () => void;
}

export function VendorForm({ onSuccess, onCancel }: VendorFormProps) {
	const currentUser = useCurrentUser();
	const isOfficer =
		currentUser?.role === "procurement_officer" ||
		currentUser?.role === "admin";

	if (!isOfficer) {
		return null;
	}

	const [createVendor] = useCreateVendorMutation();
	const {
		control,
		handleSubmit,
		reset,
		watch,
		formState: { isSubmitting },
		setError,
		setValue,
	} = useForm<VendorFormValues>({
		resolver: zodResolver(vendorSchema),
		defaultValues: {
			vendorType: "INDIVIDUAL",
			fullName: "",
			legalCompanyName: "",
			taxIdentificationNumber: "",
			email: "",
			phoneNumber: "",
		},
	});
	const vendorType = watch("vendorType");

	const onSubmit = async (values: VendorFormValues) => {
		try {
			const payload =
				values.vendorType === "INDIVIDUAL"
					? {
							vendorType: values.vendorType,
							fullName: values.fullName,
							taxIdentificationNumber:
								values.taxIdentificationNumber,
							email: values.email,
							phoneNumber: values.phoneNumber,
						}
					: {
							vendorType: values.vendorType,
							legalCompanyName: values.legalCompanyName,
							taxIdentificationNumber:
								values.taxIdentificationNumber,
							email: values.email,
							phoneNumber: values.phoneNumber,
						};

			await createVendor(payload).unwrap();
			toast.success("Vendor registration submitted successfully");
			reset();
			onSuccess?.();
		} catch (error) {
			handleSubmitError(error, { setError });
		}
	};

	return (
		<div className="mx-auto w-full max-w-2xl text-card-foreground">
			<form
				onSubmit={handleSubmit(onSubmit)}
				noValidate
				className="space-y-4"
			>
				{/* Vendor type selection */}
				<Controller
					control={control}
					name="vendorType"
					render={({ field, fieldState }) => (
						<FieldSet>
							<FieldLegend>Vendor type</FieldLegend>
							<div
								data-slot="radio-group"
								className="grid grid-cols-1 gap-3 sm:grid-cols-2"
							>
								<label className="flex cursor-pointer items-center gap-3 rounded-md border border-border p-3 hover:bg-muted/50">
									<input
										type="radio"
										name={field.name}
										value="INDIVIDUAL"
										checked={field.value === "INDIVIDUAL"}
										onChange={() => {
											field.onChange("INDIVIDUAL");
											setValue("legalCompanyName", "");
										}}
										className="size-4 accent-primary"
									/>
									<span className="text-sm font-medium">
										Individual
									</span>
								</label>
								<label className="flex cursor-pointer items-center gap-3 rounded-md border border-border p-3 hover:bg-muted/50">
									<input
										type="radio"
										name={field.name}
										value="COMPANY"
										checked={field.value === "COMPANY"}
										onChange={() => {
											field.onChange("COMPANY");
											setValue("fullName", "");
										}}
										className="size-4 accent-primary"
									/>
									<span className="text-sm font-medium">
										Company
									</span>
								</label>
							</div>
							<FieldError>{fieldState.error?.message}</FieldError>
						</FieldSet>
					)}
				/>

				{vendorType === "COMPANY" ? (
					<Controller
						control={control}
						name="legalCompanyName"
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid}>
								<FieldLabel htmlFor="legalCompanyName">
									Legal company name
								</FieldLabel>
								<Input
									{...field}
									id="legalCompanyName"
									aria-invalid={fieldState.invalid}
									aria-errormessage={
										fieldState.error?.message
									}
								/>
								<FieldError>
									{fieldState.error?.message}
								</FieldError>
							</Field>
						)}
					/>
				) : (
					<Controller
						control={control}
						name="fullName"
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid}>
								<FieldLabel htmlFor="fullName">
									Full name
								</FieldLabel>
								<Input
									{...field}
									id="fullName"
									aria-invalid={fieldState.invalid}
									aria-errormessage={
										fieldState.error?.message
									}
								/>
								<FieldError>
									{fieldState.error?.message}
								</FieldError>
							</Field>
						)}
					/>
				)}

				{/* Tin Number */}
				<Controller
					control={control}
					name="taxIdentificationNumber"
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor="taxIdentificationNumber">
								Tax identification number (TIN)
							</FieldLabel>
							<Input
								{...field}
								id="taxIdentificationNumber"
								aria-invalid={fieldState.invalid}
								aria-errormessage={fieldState.error?.message}
							/>
							<FieldError>{fieldState.error?.message}</FieldError>
						</Field>
					)}
				/>

				{/* email */}
				<Controller
					control={control}
					name="email"
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor="email">
								Vendor email
							</FieldLabel>
							<Input
								{...field}
								id="email"
								type="email"
								aria-invalid={fieldState.invalid}
								aria-errormessage={fieldState.error?.message}
							/>
							<FieldError>{fieldState.error?.message}</FieldError>
						</Field>
					)}
				/>

				{/* phonenumber */}
				<Controller
					control={control}
					name="phoneNumber"
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor="phoneNumber">
								Vendor phone number
							</FieldLabel>
							<Input
								{...field}
								id="phoneNumber"
								aria-invalid={fieldState.invalid}
								aria-errormessage={fieldState.error?.message}
							/>
							<FieldError>{fieldState.error?.message}</FieldError>
						</Field>
					)}
				/>

				<div className="flex items-center justify-end gap-3 pt-2">
					{onCancel ? (
						<Button
							type="button"
							variant="outline"
							onClick={onCancel}
						>
							Cancel
						</Button>
					) : null}
					<Button type="submit" disabled={isSubmitting}>
						{isSubmitting ? "Submitting..." : "Submit Vendor"}
					</Button>
				</div>
			</form>
		</div>
	);
}

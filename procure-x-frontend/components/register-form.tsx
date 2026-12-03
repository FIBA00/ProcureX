"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Eye, EyeOff, Check, Info } from "lucide-react";

import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { registerSchema, type RegisterValues } from "@/schemas/auth.schema";
import { ApiErrorAlertDialog } from "@/components/api-error-alert-dialog";
import { useRegisterMutation } from "@/store/features/auth/auth-api";
import type { ApiErrorBody } from "@/lib/api-error";
import { handleSubmitError } from "@/lib/handle-submit-error";
import { cn } from "cn";

export default function RegisterForm() {
	const router = useRouter();
	const [showPassword, setShowPassword] = useState(false);
	const [showConfirmPassword, setShowConfirmPassword] = useState(false);
	const [dialogError, setDialogError] = useState<ApiErrorBody | null>(null);
	const [signup] = useRegisterMutation();

	const {
		handleSubmit,
		control,
		watch,
		reset,
		setError,
		formState: { isSubmitting },
	} = useForm<RegisterValues>({
		resolver: zodResolver(registerSchema),
		mode: "onChange",
		defaultValues: {
			legalName: "",
			email: "",
			password: "",
			confirmPassword: "",
		},
	});

	const passwordValue = watch("password") || "";
	const confirmPasswordValue = watch("confirmPassword") || "";

	const isPasswordLengthValid = passwordValue.length >= 8;
	const isConfirmPasswordMatch =
		confirmPasswordValue.length >= 8 &&
		confirmPasswordValue === passwordValue;

	const onSubmit = async (data: RegisterValues) => {
		try {
			await signup(data).unwrap();
			toast.success("Registration successful");
			reset();
			router.replace("/dashboard");
		} catch (error) {
			handleSubmitError(error, {
				setError,
				onBlockingError: setDialogError,
			});
		}
	};

	return (
		<div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-lg sm:p-8">
			<div className="mb-6 space-y-1.5">
				<h1 className="text-2xl font-bold tracking-tight text-foreground">
					Create an account
				</h1>
				<p className="text-sm text-muted-foreground">
					Register as a vendor to submit bids and access the platform.
				</p>
			</div>

			<form
				onSubmit={handleSubmit(onSubmit)}
				noValidate
				className="space-y-4"
			>
				<Controller
					control={control}
					name="legalName"
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor="legalName">
								Legal Name
							</FieldLabel>
							<Input
								{...field}
								id="legalName"
								placeholder="Company or individual legal name"
								className="rounded-md"
							/>
							<FieldError>{fieldState.error?.message}</FieldError>
						</Field>
					)}
				/>

				<Controller
					control={control}
					name="email"
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor="email">Email</FieldLabel>
							<Input
								{...field}
								id="email"
								type="email"
								placeholder="Enter your email"
								className="rounded-md"
							/>
							<FieldError>{fieldState.error?.message}</FieldError>
						</Field>
					)}
				/>

				<Controller
					control={control}
					name="password"
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor="password">Password</FieldLabel>
							<div className="relative">
								<Input
									{...field}
									id="password"
									type={showPassword ? "text" : "password"}
									placeholder="Create a password (min 8 chars)"
									className={cn(
										"pr-20 rounded-md transition-colors",
										isPasswordLengthValid &&
											"border-emerald-500 focus-visible:border-emerald-500 focus-visible:ring-emerald-500/20",
									)}
								/>
								<div className="absolute inset-y-0 right-0 flex items-center gap-2 pr-3">
									{isPasswordLengthValid && (
										<span title="Minimum 8 characters met">
											<Check className="size-4 text-emerald-500" />
										</span>
									)}
									<button
										type="button"
										onClick={() =>
											setShowPassword(!showPassword)
										}
										className="text-muted-foreground hover:text-foreground focus:outline-none transition-colors"
										aria-label={
											showPassword
												? "Hide password"
												: "Show password"
										}
									>
										{showPassword ? (
											<EyeOff className="size-4" />
										) : (
											<Eye className="size-4" />
										)}
									</button>
								</div>
							</div>
							<FieldError>{fieldState.error?.message}</FieldError>
							<div className="group relative mt-1 flex items-center justify-between text-xs text-muted-foreground">
								<div className="flex items-center gap-1.5">
									<Info className="size-3.5 text-muted-foreground" />
									<span>Minimum 8 characters</span>
									<div className="pointer-events-none absolute bottom-full left-0 mb-1.5 hidden w-60 rounded-md border border-border bg-popover p-2 text-xs text-popover-foreground shadow-md group-hover:block transition-all z-10">
										Use at least 8 characters with a mix of
										letters and numbers.
									</div>
								</div>
								<span
									className={cn(
										"font-mono text-[11px]",
										isPasswordLengthValid
											? "text-emerald-500 font-semibold"
											: "text-muted-foreground",
									)}
								>
									{passwordValue.length}/8
								</span>
							</div>
						</Field>
					)}
				/>

				<Controller
					control={control}
					name="confirmPassword"
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor="confirmPassword">
								Confirm Password
							</FieldLabel>
							<div className="relative">
								<Input
									{...field}
									id="confirmPassword"
									type={
										showConfirmPassword
											? "text"
											: "password"
									}
									placeholder="Confirm your password"
									className={cn(
										"pr-20 rounded-md transition-colors",
										isConfirmPasswordMatch &&
											"border-emerald-500 focus-visible:border-emerald-500 focus-visible:ring-emerald-500/20",
									)}
								/>
								<div className="absolute inset-y-0 right-0 flex items-center gap-2 pr-3">
									{isConfirmPasswordMatch && (
										<span title="Passwords match">
											<Check className="size-4 text-emerald-500" />
										</span>
									)}
									<button
										type="button"
										onClick={() =>
											setShowConfirmPassword(
												!showConfirmPassword,
											)
										}
										className="text-muted-foreground hover:text-foreground focus:outline-none transition-colors"
										aria-label={
											showConfirmPassword
												? "Hide password"
												: "Show password"
										}
									>
										{showConfirmPassword ? (
											<EyeOff className="size-4" />
										) : (
											<Eye className="size-4" />
										)}
									</button>
								</div>
							</div>
							<FieldError>{fieldState.error?.message}</FieldError>
						</Field>
					)}
				/>

				<Button
					type="submit"
					disabled={isSubmitting}
					className="w-full mt-2"
				>
					{isSubmitting ? "Registering..." : "Sign up"}
				</Button>

				<div className="flex items-center justify-between border-t border-border pt-4 text-sm text-muted-foreground">
					<span>Already have an account?</span>
					<Link
						href="/login"
						className={buttonVariants({
							variant: "outline",
							size: "sm",
						})}
					>
						Login
					</Link>
				</div>
			</form>

			<ApiErrorAlertDialog
				error={dialogError}
				onClose={() => setDialogError(null)}
			/>
		</div>
	);
}

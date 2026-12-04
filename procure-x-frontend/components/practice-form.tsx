"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, Check, Info } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "cn";

// Zod validation schema for practice
const practiceSchema = z
	.object({
		fullName: z.string().min(2, "Name must be at least 2 characters"),
		email: z.string().email("Please enter a valid email address"),
		password: z.string().min(8, "Password must be at least 8 characters"),
		confirmPassword: z
			.string()
			.min(8, "Confirm password must be at least 8 characters"),
	})
	.refine((data) => data.password === data.confirmPassword, {
		message: "Passwords do not match",
		path: ["confirmPassword"],
	});

type PracticeFormValues = z.infer<typeof practiceSchema>;

export function PracticeForm() {
	// Eye toggle visibility states
	const [showPassword, setShowPassword] = useState(false);
	const [showConfirmPassword, setShowConfirmPassword] = useState(false);

	const {
		control,
		handleSubmit,
		watch,
		reset,
		formState: { isSubmitting },
	} = useForm<PracticeFormValues>({
		resolver: zodResolver(practiceSchema),
		mode: "onChange",
		defaultValues: {
			fullName: "",
			email: "",
			password: "",
			confirmPassword: "",
		},
	});

	// Watch values for live confirmation feedback
	const passwordValue = watch("password") || "";
	const confirmPasswordValue = watch("confirmPassword") || "";

	// Validation conditions
	const isPasswordLengthValid = passwordValue.length >= 8;
	const isConfirmPasswordMatch =
		confirmPasswordValue.length >= 8 &&
		confirmPasswordValue === passwordValue;

	const onSubmit = (values: PracticeFormValues) => {
		console.log("Practice form submitted:", values);
		alert("Form submitted successfully! Check console for values.");
		reset();
	};

	return (
		<form
			onSubmit={handleSubmit(onSubmit)}
			noValidate
			className="w-full max-w-lg space-y-5 rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-lg sm:p-8"
		>
			<div className="border-b border-border pb-3">
				<h2 className="text-xl font-bold tracking-tight text-foreground">
					Custom Input Features Practice
				</h2>
				<p className="text-xs text-muted-foreground mt-1">
					Test rectangular inputs, password eye toggle, green
					confirmation borders, and tooltips.
				</p>
			</div>

			{/* 1. Standard Input with Info Tooltip */}
			<Controller
				control={control}
				name="fullName"
				render={({ field, fieldState }) => (
					<Field data-invalid={fieldState.invalid}>
						<FieldLabel htmlFor={field.name}>Full Name</FieldLabel>
						<Input
							{...field}
							id={field.name}
							placeholder="John Doe"
							className="rounded-md"
						/>
						<FieldError>{fieldState.error?.message}</FieldError>

						{/* Info Tooltip Under Input */}
						<div className="group relative mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
							<Info className="size-3.5 text-muted-foreground" />
							<span>
								Display name shown on your public profile
							</span>
							<div className="pointer-events-none absolute bottom-full left-0 mb-1.5 hidden w-64 rounded-md border border-border bg-popover p-2 text-xs text-popover-foreground shadow-md group-hover:block transition-all z-10">
								Your full name or legal registered business name
								for identification.
							</div>
						</div>
					</Field>
				)}
			/>

			{/* 2. Email Input */}
			<Controller
				control={control}
				name="email"
				render={({ field, fieldState }) => (
					<Field data-invalid={fieldState.invalid}>
						<FieldLabel htmlFor={field.name}>
							Email Address
						</FieldLabel>
						<Input
							{...field}
							id={field.name}
							type="email"
							placeholder="john@example.com"
							className="rounded-md"
						/>
						<FieldError>{fieldState.error?.message}</FieldError>
					</Field>
				)}
			/>

			{/* 3. Password Input: Eye toggle + Length Confirmation (>= 8 gives green border & checkmark) */}
			<Controller
				control={control}
				name="password"
				render={({ field, fieldState }) => (
					<Field data-invalid={fieldState.invalid}>
						<FieldLabel htmlFor={field.name}>Password</FieldLabel>
						<div className="relative">
							<Input
								{...field}
								id={field.name}
								type={showPassword ? "text" : "password"}
								placeholder="Enter password (min 8 chars)"
								className={cn(
									"pr-20 rounded-md transition-colors",
									// Green border when 8 or more characters
									isPasswordLengthValid &&
										"border-emerald-500 focus-visible:border-emerald-500 focus-visible:ring-emerald-500/20",
								)}
							/>

							{/* Right corner icons container */}
							<div className="absolute inset-y-0 right-0 flex items-center gap-2 pr-3">
								{/* Green Checkmark when length matches requirement */}
								{isPasswordLengthValid && (
									<span title="Valid length (8+ characters)">
										<Check className="size-4 text-emerald-500" />
									</span>
								)}

								{/* Eye Toggle Button */}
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

						{/* Info Tooltip / Helper underneath */}
						<div className="group relative mt-1 flex items-center justify-between text-xs text-muted-foreground">
							<div className="flex items-center gap-1.5">
								<Info className="size-3.5 text-muted-foreground" />
								<span>Minimum 8 characters</span>
								{/* Hover popup tooltip */}
								<div className="pointer-events-none absolute bottom-full left-0 mb-1.5 hidden w-64 rounded-md border border-border bg-popover p-2 text-xs text-popover-foreground shadow-md group-hover:block transition-all z-10">
									Password must be at least 8 characters long.
									Mix letters and numbers for best security.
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
								{passwordValue.length}/8 chars
							</span>
						</div>
					</Field>
				)}
			/>

			{/* 4. Confirm Password: Eye toggle + Match confirmation */}
			<Controller
				control={control}
				name="confirmPassword"
				render={({ field, fieldState }) => (
					<Field data-invalid={fieldState.invalid}>
						<FieldLabel htmlFor={field.name}>
							Confirm Password
						</FieldLabel>
						<div className="relative">
							<Input
								{...field}
								id={field.name}
								type={showConfirmPassword ? "text" : "password"}
								placeholder="Re-enter password"
								className={cn(
									"pr-20 rounded-md transition-colors",
									// Green border when matching and valid
									isConfirmPasswordMatch &&
										"border-emerald-500 focus-visible:border-emerald-500 focus-visible:ring-emerald-500/20",
								)}
							/>

							{/* Right corner icons container */}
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

						{/* Match status feedback */}
						{confirmPasswordValue.length > 0 && (
							<p
								className={cn(
									"text-xs mt-1",
									isConfirmPasswordMatch
										? "text-emerald-500"
										: "text-destructive",
								)}
							>
								{isConfirmPasswordMatch
									? "✓ Passwords match"
									: "✗ Passwords do not match"}
							</p>
						)}
					</Field>
				)}
			/>

			<Button
				type="submit"
				disabled={isSubmitting}
				className="w-full mt-4"
			>
				Submit Test Form
			</Button>
		</form>
	);
}

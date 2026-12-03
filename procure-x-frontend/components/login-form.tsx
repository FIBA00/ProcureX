"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Controller, useForm } from "react-hook-form";
import { Eye, EyeOff, Check } from "lucide-react";

import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { loginSchema, LoginValues } from "@/schemas/auth.schema";
import { ApiErrorAlertDialog } from "./api-error-alert-dialog";
import { useLoginMutation } from "@/store/features/auth/auth-api";
import { handleSubmitError } from "@/lib/handle-submit-error";
import { ApiErrorBody } from "@/lib/api-error";
import { cn } from "cn";

export default function LoginForm() {
	const router = useRouter();
	const searchParams = useSearchParams();
	const [showPassword, setShowPassword] = useState(false);
	const [, setApiError] = useState<ApiErrorBody | null>(null);
	const [dialogError, setDialogError] = useState<ApiErrorBody | null>(null);
	const [login] = useLoginMutation();

	const {
		control,
		handleSubmit,
		watch,
		formState: { isSubmitting },
		setError,
		reset,
	} = useForm<LoginValues>({
		resolver: zodResolver(loginSchema),
		mode: "onChange",
		defaultValues: {
			email: "",
			password: "",
		},
	});

	const passwordValue = watch("password") || "";
	const isPasswordLengthValid = passwordValue.length >= 8;

	const onSubmit = async (data: LoginValues) => {
		try {
			setApiError(null);
			await login(data).unwrap();
			toast.success("Login successful");
			const next = searchParams.get("next");
			const destination =
				next?.startsWith("/") && !next.startsWith("//")
					? next
					: "/dashboard";
			router.replace(destination);
			reset();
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
					Login
				</h1>
				<p className="text-sm text-muted-foreground">
					Enter your email and password to access your account.
				</p>
			</div>

			<form
				onSubmit={handleSubmit(onSubmit)}
				noValidate
				className="space-y-4"
			>
				<Controller
					control={control}
					name="email"
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor={field.name}>Email</FieldLabel>
							<Input
								id={field.name}
								type="email"
								placeholder="Enter your email"
								className="rounded-2xl"
								{...field}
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
							<FieldLabel htmlFor={field.name}>
								Password
							</FieldLabel>
							<div className="relative">
								<Input
									id={field.name}
									type={showPassword ? "text" : "password"}
									placeholder="Enter your password"
									className={cn(
										"pr-16  transition-colors",
										isPasswordLengthValid &&
											"border-emerald-500 focus-visible:border-emerald-500 focus-visible:ring-emerald-500/20",
									)}
									{...field}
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
						</Field>
					)}
				/>

				<Button
					type="submit"
					disabled={isSubmitting}
					className="w-full mt-2 hover:scale-105 transition-transform hover:font-2xl"
				>
					{isSubmitting ? "Logging in..." : "Login"}
				</Button>

				<div className="flex items-center justify-between border-t border-border pt-4 text-sm text-muted-foreground">
					<span>Don&apos;t have an account?</span>
					<Link
						href="/signup"
						className={buttonVariants({
							variant: "outline",
							size: "sm",
						})}
					>
						Register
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

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { useCurrentUser } from "@/store/features/auth/use-current-user";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { handleSubmitError } from "@/lib/handle-submit-error";
import {
	createTenderSchema,
	type CreateTenderValues,
} from "@/schemas/tender.schema";
import { useCreateTenderMutation } from "@/store/features/tenders/tenders-api";

function getLocalDateTimeValue() {
	const now = new Date();
	return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
		.toISOString()
		.slice(0, 16);
}

export default function CreateTenderPage() {
	const currentUser = useCurrentUser();
	const isOfficer =
		currentUser?.role === "procurement_officer" ||
		currentUser?.role === "admin";

	if (!isOfficer) {
		return (
			<section className="mx-auto w-full max-w-3xl space-y-6">
				<header>
					<p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
						Planning · Tenders
					</p>
					<h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
						Not authorized
					</h1>
					<p className="mt-1.5 text-sm text-muted-foreground sm:text-base">
						Only procurement officers and administrators can create
						tenders.
					</p>
				</header>
				<div className="rounded-xl border bg-card p-6">
					<Link href="/tenders" className={buttonVariants()}>
						Back to tenders
					</Link>
				</div>
			</section>
		);
	}

	const router = useRouter();
	const [createTender] = useCreateTenderMutation();
	const {
		register,
		handleSubmit,
		setError,
		formState: { errors, isSubmitting },
	} = useForm<CreateTenderValues>({
		resolver: zodResolver(createTenderSchema),
		defaultValues: {
			title: "",
			referenceNumber: "",
			estimatedBudget: undefined,
			closingAt: "",
		},
	});

	const onSubmit = async (values: CreateTenderValues) => {
		try {
			const tender = await createTender({
				title: values.title.trim(),
				referenceNumber: values.referenceNumber.trim(),
				estimatedBudget: String(values.estimatedBudget),
				closingAt: new Date(values.closingAt).toISOString(),
			}).unwrap();

			toast.success(
				`Requisition ${tender.referenceNumber} created as a draft.`,
			);
			router.push("/tenders");
		} catch (error) {
			handleSubmitError(error, { setError });
		}
	};

	return (
		<section className="w-full space-y-6">
			<header className="flex flex-wrap items-end justify-between gap-4">
				<div>
					<p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
						Planning · Step 1 of 3
					</p>
					<h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
						New requisition
					</h1>
					<p className="mt-1.5 text-sm text-muted-foreground sm:text-base">
						Start a solicitation and save it privately as a draft.
					</p>
				</div>
				</header>

			<div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(18rem,0.8fr)]">
				<form
					onSubmit={handleSubmit(onSubmit)}
					className="space-y-6 rounded-xl border bg-card p-5 shadow-xs sm:p-6"
					noValidate
				>
					<div>
						<h2 className="text-base font-semibold">
							Requisition details
						</h2>
						<p className="mt-1 text-sm text-muted-foreground">
							Provide the solicitation details for the initial
							draft.
						</p>
					</div>

					<div className="grid gap-5 sm:grid-cols-2">
						<Field
							data-invalid={Boolean(errors.title)}
							className="sm:col-span-2"
						>
							<FieldLabel htmlFor="title">
								Solicitation title
							</FieldLabel>
							<Input
								id="title"
								placeholder="e.g. Supply of office equipment"
								aria-invalid={Boolean(errors.title)}
								{...register("title")}
							/>
							<FieldError>{errors.title?.message}</FieldError>
						</Field>

						<Field data-invalid={Boolean(errors.referenceNumber)}>
							<FieldLabel htmlFor="referenceNumber">
								Requisition reference
							</FieldLabel>
							<Input
								id="referenceNumber"
								placeholder="e.g. PR-2026-001"
								aria-invalid={Boolean(errors.referenceNumber)}
								{...register("referenceNumber")}
							/>
							<FieldError>
								{errors.referenceNumber?.message}
							</FieldError>
						</Field>

						<Field data-invalid={Boolean(errors.estimatedBudget)}>
							<FieldLabel htmlFor="estimatedBudget">
								Estimated budget (ETB)
							</FieldLabel>
							<Input
								id="estimatedBudget"
								type="number"
								min="0.01"
								step="0.01"
								placeholder="0.00"
								aria-invalid={Boolean(errors.estimatedBudget)}
								{...register("estimatedBudget", {
									valueAsNumber: true,
								})}
							/>
							<FieldError>
								{errors.estimatedBudget?.message}
							</FieldError>
						</Field>

						<Field
							data-invalid={Boolean(errors.closingAt)}
							className="sm:col-span-2"
						>
							<FieldLabel htmlFor="closingAt">
								Bid submission deadline
							</FieldLabel>
							<Input
								id="closingAt"
								type="datetime-local"
								min={getLocalDateTimeValue()}
								aria-invalid={Boolean(errors.closingAt)}
								{...register("closingAt")}
							/>
							<FieldError>{errors.closingAt?.message}</FieldError>
						</Field>
					</div>

					<div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
						<p className="text-sm text-muted-foreground">
							This creates a private draft; it does not publish to
							vendors.
						</p>
						<div className="flex items-center gap-2 shrink-0">
							<Link
								href="/tenders"
								className={buttonVariants({ variant: "outline" })}
							>
								Cancel
							</Link>
							<Button type="submit" disabled={isSubmitting}>
								{isSubmitting
									? "Creating draft..."
									: "Create draft"}
							</Button>
						</div>
					</div>
				</form>

				<aside className="space-y-5 rounded-xl border bg-card p-5 shadow-xs sm:p-6">
					<div>
						<p className="text-xs font-medium uppercase tracking-wider text-primary">
							Step 1 · Requisition
						</p>
						<h2 className="mt-2 text-lg font-semibold">
							Internal until you publish
						</h2>
						<p className="mt-2 text-sm leading-6 text-muted-foreground">
							Creating this requisition saves a tender in DRAFT.
							Suppliers cannot see or bid on it until a
							procurement officer publishes it.
						</p>
					</div>

					<ol className="space-y-3 border-t pt-4 text-sm">
						<li className="flex gap-3">
							<span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
								1
							</span>
							<div>
								<p className="font-medium">
									Create requisition
								</p>
								<p className="text-muted-foreground">
									Current step
								</p>
							</div>
						</li>
						<li className="flex gap-3 text-muted-foreground">
							<span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
								2
							</span>
							<div>
								<p className="font-medium">
									Review and publish
								</p>
								<p>Make the tender visible to suppliers</p>
							</div>
						</li>
						<li className="flex gap-3 text-muted-foreground">
							<span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
								3
							</span>
							<div>
								<p className="font-medium">Receive bids</p>
								<p>Suppliers submit before the deadline</p>
							</div>
						</li>
					</ol>
				</aside>
			</div>
		</section>
	);
}

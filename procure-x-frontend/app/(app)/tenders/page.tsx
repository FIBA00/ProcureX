"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

import { toast } from "sonner";

import { buttonVariants } from "@/components/ui/button";
import { normalizeApiError } from "@/lib/api-error";
import { useCurrentUser } from "@/store/features/auth/use-current-user";
import {
	useGetTendersQuery,
	useGetTenderByIdQuery,
	usePublishTenderMutation,
	useGetPresignedUrlMutation,
	useSealBidMutation,
} from "@/store/features/tenders/tenders-api";
import type { PaginatedTendersResponse } from "@/store/features/tenders/tenders-api";

function formatBudget(value: string) {
	const amount = Number(value);
	return Number.isFinite(amount)
		? `${amount.toLocaleString()} ETB`
		: `${value} ETB`;
}

function formatDate(value: string) {
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function TenderCard({
	tender,
	isSelected,
	onSelect,
	onPublish,
	isPublishing,
	isOfficer,
}: {
	tender: PaginatedTendersResponse["items"][number];
	isSelected: boolean;
	onSelect: (tender: PaginatedTendersResponse["items"][number]) => void;
	onPublish: (tenderId: string) => void;
	isPublishing: boolean;
	isOfficer: boolean;
}) {
	const isDraft = tender.status.toUpperCase() === "DRAFT";
	const userHasBid = tender.userHasBid ?? false;
	const statusClass =
		tender.expired
			? "bg-destructive/10 text-destructive"
			: tender.status.toUpperCase() === "SEALED"
			? "bg-primary/10 text-primary"
			: userHasBid
			? "bg-primary/10 text-primary"
			: isDraft
			? "bg-muted text-muted-foreground"
			: tender.status.toUpperCase() === "PUBLISHED"
			? "bg-primary/10 text-primary"
			: "bg-secondary/10 text-secondary";

	const statusLabel = userHasBid
		? "Submitted"
		: tender.expired
		? "Expired"
		: tender.status;

	return (
		<li
			className={`group flex items-center justify-between gap-3 border rounded-xl bg-card px-4 py-3 cursor-pointer transition-colors hover:bg-accent ${
				isSelected ? "ring-1 ring-primary bg-accent/50" : ""
			}`}
			onClick={() => onSelect(tender)}
		>
			<div className="flex items-center gap-3 min-w-0">
				<h3 className="text-sm font-semibold truncate">
					{tender.title}
				</h3>
				<p className="text-xs text-muted-foreground truncate">
					{tender.referenceNumber}
				</p>
			</div>

			<div className="flex items-center gap-2 shrink-0">
				<span
					className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${statusClass}`}
				>
					{statusLabel}
				</span>
				{isDraft && isOfficer && !userHasBid ? (
					<button
						type="button"
						className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
						disabled={isPublishing || tender.expired}
						onClick={(e) => {
							e.stopPropagation();
							onPublish(tender.id);
						}}
					>
						{isPublishing ? "..." : "Publish"}
					</button>
				) : null}
			</div>
		</li>
	);
}

function createSha256(blob: Blob | File) {
	return blob
		.arrayBuffer()
		.then((buffer) => crypto.subtle.digest("SHA-256", buffer))
		.then((digest) =>
			Array.from(new Uint8Array(digest), (byte) =>
				byte.toString(16).padStart(2, "0"),
			).join(""),
		);
}

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const ACCEPTED_FILE_TYPES = new Set([
	"application/pdf",
	"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
	"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
	"image/jpeg",
	"image/png",
]);

function TenderSealPane({
	tenderId,
	expired,
}: {
	tenderId: string;
	expired: boolean;
}) {
	const [file, setFile] = useState<File | null>(null);
	const [encryptedFinancial, setEncryptedFinancial] = useState("");
	const [fileKey, setFileKey] = useState<string | null>(null);
	const [checksum, setChecksum] = useState<string | null>(null);
	const [uploadStatus, setUploadStatus] = useState<
		"idle" | "uploading" | "uploaded" | "error"
	>("idle");
	const [isSealing, setIsSealing] = useState(false);
	const [validationError, setValidationError] = useState<string | null>(null);

	const [getPresignedUrl] = useGetPresignedUrlMutation();
	const [sealBid] = useSealBidMutation();

	if (expired) {
		return (
			<div
				className="rounded-md border border-destructive/50 bg-destructive/50 px-3 py-2 text-xs text-destructive"
			>
				This tender&apos;s bidding deadline has passed. Upload and
				sealing are disabled.
			</div>
		);
	}

	const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		const f = event.currentTarget.files?.[0] ?? null;
		setFile(f);
		setFileKey(null);
		setChecksum(null);
		setUploadStatus("idle");
		setValidationError(null);
		if (!f) return;
		if (!ACCEPTED_FILE_TYPES.has(f.type)) {
			setValidationError("Choose a PDF, DOCX, XLSX, JPEG, or PNG file.");
			return;
		}
		if (f.size > MAX_FILE_SIZE) {
			setValidationError("The document must be 50 MB or smaller.");
			return;
		}
	};

	const handleUpload = async () => {
		if (!file) {
			setValidationError("Select a technical proposal document.");
			return;
		}
		if (!ACCEPTED_FILE_TYPES.has(file.type)) {
			setValidationError("Choose a PDF, DOCX, XLSX, JPEG, or PNG file.");
			return;
		}
		if (file.size > MAX_FILE_SIZE) {
			setValidationError("The document must be 50 MB or smaller.");
			return;
		}

		setValidationError(null);
		setUploadStatus("uploading");

		try {
			const hash = await createSha256(file);
			setChecksum(hash);

			const signed = await getPresignedUrl({
				tenderId,
				filename: file.name,
				contentType: file.type,
				filesize: file.size,
			}).unwrap();

			const uploadResponse = await fetch(signed.uploadUrl, {
				method: "PUT",
				headers: { "Content-Type": file.type },
				body: file,
			});
			if (!uploadResponse.ok) {
				throw new Error(
					`Document upload failed (${uploadResponse.status}).`,
				);
			}

			setFileKey(signed.fileKey);
			setUploadStatus("uploaded");
			toast.success("Document uploaded.");
		} catch (error) {
			setUploadStatus("error");
			const message =
				error instanceof Error
					? error.message
					: normalizeApiError(error).message;
			toast.error(message);
		}
	};

	const handleSeal = async () => {
		if (!fileKey || !checksum) {
			setValidationError("Upload a document before sealing.");
			return;
		}

		// Auto-generate a sealed placeholder when no ciphertext is provided.
		let financialPayload = encryptedFinancial.trim();
		if (!financialPayload) {
			financialPayload = await createSha256(
				new Blob([`${tenderId}:${checksum}:${Date.now()}`]),
			);
		}

		setValidationError(null);
		setIsSealing(true);

		try {
			const receipt = await sealBid({
				tenderId,
				s3Key: fileKey,
				checksum,
				encryptedFinancial: financialPayload,
			}).unwrap();

			setIsSealing(false);
			toast.success(`Bid sealed. Receipt: ${receipt.bidId}`);
			setFile(null);
			setEncryptedFinancial("");
			setFileKey(null);
			setChecksum(null);
			setUploadStatus("idle");
		} catch (error) {
			setIsSealing(false);
			const message =
				error instanceof Error
					? error.message
					: normalizeApiError(error).message;
			toast.error(message);
		}
	};

	const isDraft = tenderId ? true : false; // placeholder; status known from detail

	return (
		<div className="space-y-5">
			{uploadStatus === "uploaded" ? (
				<div
					className="rounded-md border border-green/50 bg-green/50 px-3 py-2 text-xs text-green"
				>
					Document uploaded ({file?.name}). Ready to seal.
				</div>
			) : uploadStatus === "error" ? (
				<div className="rounded-md border border-destructive/50 bg-destructive/50 px-3 py-2 text-xs text-destructive">
					Upload failed. Try again.
				</div>
			) : null}

			{validationError && (
				<p role="alert" className="text-sm text-destructive">
					{validationError}
				</p>
			)}

			<div className="space-y-2">
				<label
					htmlFor="tender-document"
					className="text-sm font-medium"
				>
					Technical proposal document
				</label>
				<div className="flex flex-col sm:flex-row items-center gap-2">
					<label
						htmlFor="tender-document"
						className="flex-1 min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm overflow-hidden cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 transition-colors hover:border-primary/50"
					>
						<input
							id="tender-document"
							type="file"
							accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png"
							onChange={handleFileChange}
							disabled={uploadStatus === "uploading"}
							className="sr-only"
						/>
						{file ? file.name : "Choose file"}
					</label>
					<button
						type="button"
						disabled={
							!file ||
							uploadStatus === "uploading" ||
							uploadStatus === "uploaded"
						}
						className={buttonVariants()}
						onClick={handleUpload}
					>
						{uploadStatus === "uploading"
							? "Uploading..."
							: uploadStatus === "uploaded"
							? "Uploaded"
							: "Upload document"}
					</button>
				</div>
				{file && (
					<p className="text-xs text-muted-foreground">
						Selected: {file.name}
					</p>
				)}
				<p className="text-xs text-muted-foreground">
					PDF, DOCX, XLSX, JPEG, or PNG. Maximum size: 50 MB.
				</p>
			</div>

			<div className="space-y-2">
				<label
					htmlFor="tender-encrypted-financial"
					className="text-sm font-medium"
				>
					Encrypted financial payload
				</label>
				<textarea
					id="tender-encrypted-financial"
					className="min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-60"
					value={encryptedFinancial}
					onChange={(event) => {
						setEncryptedFinancial(event.currentTarget.value);
						setValidationError(null);
					}}
					placeholder="Paste ciphertext from the approved encryption tool (optional)"
					disabled={isSealing}
				/>
				<p className="text-xs text-muted-foreground">
					Enter ciphertext created by your approved encryption tool.
					Left empty, a sealed placeholder is generated automatically.
				</p>
			</div>

			<button
				type="button"
				disabled={
					!fileKey ||
					!checksum ||
					isSealing
				}
				className={buttonVariants()}
				onClick={handleSeal}
			>
				{isSealing ? "Sealing..." : "Seal bid"}
			</button>
		</div>
	);
}

export default function TendersPage() {
	const [page, setPage] = useState(1);
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const [isSmall, setIsSmall] = useState(true);
	const currentUser = useCurrentUser();
	const isOfficer =
		currentUser?.role === "procurement_officer" ||
		currentUser?.role === "admin";

	useEffect(() => {
		setIsSmall(window.innerWidth < 1024);
		const onResize = () => setIsSmall(window.innerWidth < 1024);
		window.addEventListener("resize", onResize);
		return () => window.removeEventListener("resize", onResize);
	}, []);

	const { data, isLoading, isError } = useGetTendersQuery({
		page,
		size: 10,
	});
	const { data: detail, isLoading: detailLoading } = useGetTenderByIdQuery(
		selectedId ?? "",
		{ skip: !selectedId },
	);
	const [publishTender, { isLoading: isPublishing }] =
		usePublishTenderMutation();

	const items = data?.items ?? [];
	const meta = data?.meta;
	const totalPages = meta?.totalPages ?? 1;
	const canPrev = page > 1;
	const canNext = page < totalPages;

	// Auto-select the first tender on load / when returning from another page
	// so the details pane is never empty by default.
	useEffect(() => {
		if (!selectedId && items.length > 0) {
			setSelectedId(items[0].id);
		}
	}, [items, selectedId]);

	const selected = detail ?? null;

	const handleSelect = (tender: PaginatedTendersResponse["items"][number]) => {
		setSelectedId(tender.id);
	};

	const handlePublish = async (tenderId: string) => {
		const toastId = toast.loading("Publishing tender...");
		try {
			const result = await publishTender(tenderId).unwrap();
			toast.success(
				`Tender published. Escrow reference: ${result.escrowRef}`,
				{ id: toastId },
			);
			setSelectedId(result.id);
		} catch (error) {
			toast.error(normalizeApiError(error).message, { id: toastId });
		}
	};

	const statusPill = (status: string, expired?: boolean, userHasBid?: boolean) => {
		const upper = status.toUpperCase();
		if (userHasBid) return "bg-primary/10 text-primary";
		if (expired) return "bg-destructive/10 text-destructive";
		if (upper === "SEALED") return "bg-primary/10 text-primary";
		if (upper === "DRAFT") return "bg-muted text-muted-foreground";
		if (upper === "PUBLISHED") return "bg-primary/10 text-primary";
		return "bg-secondary/10 text-secondary";
	};

	// Small screens: when a tender is selected, show only the details view.
	if (isSmall && selectedId) {
		return (
			<section className="w-full min-h-[calc(100svh-8rem)] flex flex-col">
				<header className="flex flex-wrap items-end justify-between gap-4 shrink-0 border-b px-4 py-3 bg-background">
					<button
						type="button"
						className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted"
						onClick={() => setSelectedId(null)}
					>
						<svg
							width="16"
							height="16"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="2"
							strokeLinecap="round"
							strokeLinejoin="round"
						>
							<line x1="19" y1="12" x2="5" y2="12" />
							<line x1="12" y1="19" x2="12" y2="5" />
						</svg>
					</button>
					<div>
						<p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
							Tender details
						</p>
						<h1 className="mt-1 text-xl font-semibold tracking-tight">
							{selected?.title}
						</h1>
					</div>
					<div className="flex items-center gap-2 shrink-0"></div>
				</header>

				{detailLoading ? (
					<p className="p-5 text-sm text-muted-foreground flex-1">
						Loading tender details...
					</p>
				) : !selected ? (
					<p className="p-5 text-sm text-muted-foreground flex-1">
						Tender not found.
					</p>
				) : (
					<div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
						<div className="flex flex-wrap items-start justify-between gap-4">
							<div>
								<p className="text-sm text-muted-foreground">
									{selected.referenceNumber}
								</p>
							</div>
							<span
								className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${statusPill(
									selected.status,
									selected.expired,
									selected.userHasBid,
								)}`}
							>
								{selected.userHasBid
									? "Submitted"
									: selected.expired
									? "Expired"
									: selected.status}
							</span>
						</div>

									<Link
										href={`/tenders/${selected.id}`}
										className={buttonVariants({
											variant: "default",
										})}
									>
										Back to tender
									</Link>

									<dl className="grid gap-5 text-sm sm:grid-cols-3">
										<div>
											<dt className="text-xs text-muted-foreground">
												Estimated budget
											</dt>
								<dd className="mt-1 font-medium">
									{formatBudget(selected.estimatedBudget)}
								</dd>
							</div>
							<div>
								<dt className="text-xs text-muted-foreground">
									Closing date
								</dt>
								<dd className="mt-1 font-medium">
									{formatDate(selected.closingAt)}
								</dd>
							</div>
							{isOfficer && (
								<div>
									<dt className="text-xs text-muted-foreground">
										Submitted bids
									</dt>
									<dd className="mt-1 font-medium">
										{selected.totalBids}
									</dd>
								</div>
							)}
						</dl>

						{selected.status.toUpperCase() === "PUBLISHED" &&
							!selected.expired && !isOfficer && (
								<div className="rounded-xl border bg-card p-5">
									<h2 className="text-base font-semibold mb-4">
										Bid submissions
									</h2>
									{selected.userHasBid ? (
										<div className="space-y-3">
											<div className="rounded-md border border-green/50 bg-green/50 px-3 py-2 text-xs text-green">
												You have already submitted a bid
												for this tender.
											</div>
											<div className="flex flex-wrap items-center gap-2">
												<Link
													href={`/tenders/${selected.id}/bids`}
													className={buttonVariants({
														variant: "default",
													})}
												>
													View my bids
												</Link>
												<Link
													href={`/tenders/${selected.id}/billing`}
													className={buttonVariants({
														variant: "outline",
													})}
												>
													View billing
												</Link>
											</div>
										</div>
									) : (
										<TenderSealPane
											tenderId={selected.id}
											expired={selected.expired}
										/>
									)}
								</div>
							)}

						<div className="flex flex-wrap items-center gap-2">
							<Link
								href={`/tenders/${selected.id}/billing`}
								className={buttonVariants({
									variant: "outline",
								})}
							>
								View billing
							</Link>
						</div>
					</div>
				)}
			</section>
		);
	}

	return (
		<section className="w-full flex-1 min-h-0 flex flex-col">
			<nav className="flex items-center gap-2 shrink-0 px-4 py-2 text-xs text-muted-foreground">
				<Link href="/dashboard" className="hover:text-foreground">
					Home
				</Link>
				<span className="text-muted-foreground/50">/</span>
				<span className="text-foreground">Tenders</span>
			</nav>
			<header className="flex flex-wrap items-end justify-between gap-4 shrink-0 border-b px-4 py-3 bg-background">
				<div>
					<p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
						Planning &amp; tenders
					</p>
					<h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
						Tenders
					</h1>
					<p className="mt-1 text-sm text-muted-foreground sm:text-base">
						Review tender status, deadlines, and bid activity.
					</p>
				</div>
				<div className="flex flex-wrap items-center gap-2 shrink-0">
					<Link
						href="/analytics"
						className={buttonVariants({ variant: "outline" })}
					>
						View analytics
					</Link>
					{isOfficer && (
						<Link href="/tenders/create" className={buttonVariants()}>
							New requisition
						</Link>
					)}
				</div>
			</header>

			<div className="flex-1 min-h-0 overflow-hidden">
				{isSmall ? (
					<div className="flex-1 min-h-0 overflow-y-auto p-4">
						<div className="flex items-center justify-between gap-4 border-b px-4 py-3">
							<div>
								<h2 className="font-semibold">
									Tender register
								</h2>
								<p className="text-sm text-muted-foreground">
									{meta?.total ?? 0} tenders
								</p>
							</div>
						</div>

						{isLoading && (
							<p className="p-5 text-sm text-muted-foreground flex-1">
								Loading tenders...
							</p>
						)}
						{isError && (
							<p role="alert" className="p-5 text-sm text-destructive flex-1">
								Could not load tenders.
							</p>
						)}
						{!isLoading && !isError && items.length === 0 && (
							<p className="p-5 text-sm text-muted-foreground flex-1">
								No tenders found.
							</p>
						)}

						{!isLoading && !isError && items.length > 0 && (
							<div className="divide-y space-y-2">
								<ul className="space-y-2">
									{items.map((tender) => (
										<TenderCard
											key={tender.id}
											tender={tender}
											isSelected={selectedId === tender.id}
											onSelect={handleSelect}
											onPublish={handlePublish}
											isPublishing={isPublishing}
											isOfficer={isOfficer}
										/>
									))}
								</ul>

								{totalPages > 1 && (
									<div className="mt-4 flex items-center justify-between gap-2 shrink-0">
										<button
											type="button"
											disabled={!canPrev}
											className="inline-flex items-center rounded-md border bg-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50 disabled:pointer-events-none"
											onClick={() => setPage((p) => p - 1)}
										>
											Prev
										</button>
										<span className="text-xs text-muted-foreground">
											Page {page} of {totalPages}
										</span>
										<button
											type="button"
											disabled={!canNext}
											className="inline-flex items-center rounded-md border bg-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50 disabled:pointer-events-none"
											onClick={() => setPage((p) => p + 1)}
										>
											Next
										</button>
									</div>
								)}
							</div>
						)}
					</div>
				) : (
					<div className="flex flex-1 min-h-0 overflow-hidden">
						<div className="w-1/3 min-w-0 flex flex-col overflow-hidden border-r">
							<div className="flex items-center justify-between gap-4 border-b px-5 py-4 shrink-0">
								<div>
									<h2 className="font-semibold">
										Tender register
									</h2>
									<p className="text-sm text-muted-foreground">
										{meta?.total ?? 0} tenders
									</p>
								</div>
							</div>

							{isLoading && (
								<p className="p-5 text-sm text-muted-foreground flex-1">
									Loading tenders...
								</p>
							)}
							{isError && (
								<p role="alert" className="p-5 text-sm text-destructive flex-1">
									Could not load tenders.
								</p>
							)}
							{!isLoading && !isError && items.length === 0 && (
								<p className="p-5 text-sm text-muted-foreground flex-1">
									No tenders found.
								</p>
							)}

							{!isLoading && !isError && items.length > 0 && (
								<div className="flex-1 min-h-0 overflow-y-auto divide-y p-4">
									<ul className="space-y-2">
										{items.map((tender) => (
											<TenderCard
												key={tender.id}
												tender={tender}
												isSelected={selectedId === tender.id}
												onSelect={handleSelect}
												onPublish={handlePublish}
												isPublishing={isPublishing}
												isOfficer={isOfficer}
											/>
										))}
									</ul>

									{totalPages > 1 && (
										<div className="mt-4 flex items-center justify-between gap-2 shrink-0">
											<button
												type="button"
												disabled={!canPrev}
												className="inline-flex items-center rounded-md border bg-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50 disabled:pointer-events-none"
												onClick={() => setPage((p) => p - 1)}
											>
												Prev
											</button>
											<span className="text-xs text-muted-foreground">
												Page {page} of {totalPages}
											</span>
											<button
												type="button"
												disabled={!canNext}
												className="inline-flex items-center rounded-md border bg-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50 disabled:pointer-events-none"
												onClick={() => setPage((p) => p + 1)}
											>
												Next
											</button>
										</div>
									)}
								</div>
							)}
						</div>

						<div className="flex-1 min-w-0 flex flex-col overflow-hidden border-l">
							{detailLoading ? (
								<div className="flex-1 flex flex-col items-center justify-center text-muted-foreground">
									<p className="text-sm">
										Loading tender details...
									</p>
								</div>
							) : !selected ? (
								<div className="flex-1 flex flex-col items-center justify-center text-muted-foreground">
									<p className="text-sm">
										Select a tender to view its details.
									</p>
								</div>
							) : (
								<div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
									<div className="flex flex-wrap items-start justify-between gap-4">
										<div>
											<p className="text-sm text-muted-foreground">
												{selected.referenceNumber}
											</p>
										</div>
										<span
											className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${statusPill(
												selected.status,
												selected.expired,
												selected.userHasBid,
											)}`}
										>
											{selected.userHasBid
												? "Submitted"
												: selected.expired
												? "Expired"
												: selected.status}
										</span>
									</div>

									<Link
										href={`/tenders/${selected.id}`}
										className={buttonVariants({
											variant: "default",
										})}
									>
										Back to tender
									</Link>

									<dl className="grid gap-5 text-sm sm:grid-cols-3">
										<div>
											<dt className="text-xs text-muted-foreground">
												Estimated budget
											</dt>
											<dd className="mt-1 font-medium">
												{formatBudget(selected.estimatedBudget)}
											</dd>
										</div>
										<div>
											<dt className="text-xs text-muted-foreground">
												Closing date
											</dt>
											<dd className="mt-1 font-medium">
												{formatDate(selected.closingAt)}
											</dd>
										</div>
										{isOfficer && (
											<div>
												<dt className="text-xs text-muted-foreground">
													Submitted bids
												</dt>
												<dd className="mt-1 font-medium">
													{selected.totalBids}
												</dd>
											</div>
										)}
									</dl>

									{selected.status.toUpperCase() === "PUBLISHED" &&
										!selected.expired && !isOfficer && (
											<div className="rounded-xl border bg-card p-5">
												<h2 className="text-base font-semibold mb-4">
													Bid submissions
												</h2>
												{selected.userHasBid ? (
													<div className="space-y-3">
														<div className="rounded-md border border-green/50 bg-green/50 px-3 py-2 text-xs text-green">
															You have already submitted a bid
															for this tender.
														</div>
														<div className="flex flex-wrap items-center gap-2">
															<Link
																href={`/tenders/${selected.id}/bids`}
																className={buttonVariants({
																	variant: "default",
																})}
															>
																View my bids
															</Link>
															<Link
																href={`/tenders/${selected.id}/billing`}
																className={buttonVariants({
																	variant: "outline",
																})}
															>
																View billing
															</Link>
														</div>
													</div>
												) : (
													<TenderSealPane
														tenderId={selected.id}
														expired={selected.expired}
													/>
												)}
											</div>
										)}

									<div className="flex flex-wrap items-center gap-2">
										<Link
											href={`/tenders/${selected.id}/billing`}
											className={buttonVariants({
												variant: "outline",
											})}
										>
											View billing
										</Link>
									</div>
								</div>
							)}
						</div>
					</div>
				)}
			</div>
		</section>
	);
}

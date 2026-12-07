"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

import { toast } from "sonner";

import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { normalizeApiError } from "@/lib/api-error";
import { useCurrentUser } from "@/store/features/auth/use-current-user";
import {
	useGetPresignedUrlMutation,
	useSealBidMutation,
	useGetTenderBidsQuery,
} from "@/store/features/tenders/tenders-api";

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const ACCEPTED_FILE_TYPES = new Set([
	"application/pdf",
	"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
	"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
	"image/jpeg",
	"image/png",
]);

async function createSha256(file: File) {
	const digest = await crypto.subtle.digest(
		"SHA-256",
		await file.arrayBuffer(),
	);
	return Array.from(new Uint8Array(digest), (byte) =>
		byte.toString(16).padStart(2, "0"),
	).join("");
}

async function encryptAmount(amount: string) {
	const encoder = new TextEncoder();
	const data = encoder.encode(amount);
	const key = await crypto.subtle.generateKey(
		{ name: "AES-GCM", length: 256 },
		true,
		["encrypt"],
	);
	const iv = crypto.getRandomValues(new Uint8Array(12));
	const ciphertext = await crypto.subtle.encrypt(
		{ name: "AES-GCM", iv },
		key,
		data,
	);
	const combined = new Uint8Array(iv.length + ciphertext.byteLength);
	combined.set(iv);
	combined.set(new Uint8Array(ciphertext), iv.length);
	return btoa(String.fromCharCode(...combined));
}

interface BidSubmissionVaultProps {
	tenderId: string;
}

export function BidSubmissionVault({ tenderId }: BidSubmissionVaultProps) {
	const currentUser = useCurrentUser();
	const isSupplier = currentUser?.role === "supplier";

	const [showForm, setShowForm] = useState(false);
const [file, setFile] = useState<File | null>(null);
const [bidAmount, setBidAmount] = useState("");
const [validationError, setValidationError] = useState<string | null>(null);
const [isUploading, setIsUploading] = useState(false);
const [getPresignedUrl] = useGetPresignedUrlMutation();
const [sealBid] = useSealBidMutation();

	const { data: bids, isLoading, isError } = useGetTenderBidsQuery(tenderId);

	const tenderBids = bids ?? [];

	const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		setValidationError(null);

		if (!file) {
			setValidationError("Select a technical proposal document.");
			return;
		}
		if (!ACCEPTED_FILE_TYPES.has(file.type)) {
			setValidationError(
				"Choose a PDF, DOCX, XLSX, JPEG, or PNG file.",
			);
			return;
		}
		if (file.size > MAX_FILE_SIZE) {
			setValidationError("The document must be 50 MB or smaller.");
			return;
		}
		if (!bidAmount.trim()) {
			setValidationError("Enter the bid amount before submitting.");
			return;
		}
		const amountNum = Number(bidAmount);
		if (!Number.isFinite(amountNum) || amountNum <= 0) {
			setValidationError("Enter a valid positive bid amount.");
			return;
		}

		const toastId = toast.loading("Preparing sealed bid...");
		setIsUploading(true);

		try {
			const checksum = await createSha256(file);
			const encryptedPayload = await encryptAmount(bidAmount.trim());
			const signedUpload = await getPresignedUrl({
				tenderId,
				filename: file.name,
				contentType: file.type,
				filesize: file.size,
			}).unwrap();

			const uploadResponse = await fetch(signedUpload.uploadUrl, {
				method: "PUT",
				headers: { "Content-Type": file.type },
				body: file,
			});
			if (!uploadResponse.ok) {
				throw new Error(
					`Document upload failed (${uploadResponse.status}). Please try again.`,
				);
			}

			await sealBid({
				tenderId,
				s3Key: signedUpload.fileKey,
				checksum,
				encryptedFinancial: encryptedPayload,
			}).unwrap();

			toast.success("Bid submitted successfully.", { id: toastId });
			setFile(null);
			setBidAmount("");
			setShowForm(false);
		} catch (error) {
			const message =
				error instanceof Error
					? error.message
					: normalizeApiError(error).message;
			toast.error(message, { id: toastId });
		} finally {
			setIsUploading(false);
		}
	};

	if (isLoading) {
		return (
			<p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
				Loading bids...
			</p>
		);
	}

	if (isError) {
		return (
			<p role="alert" className="rounded-xl border bg-card p-5 text-sm text-destructive">
				Could not load bids.
			</p>
		);
	}

	return (
		<div className="space-y-5">
			{isSupplier && !showForm && (
				<button
					type="button"
					className={buttonVariants()}
					onClick={() => setShowForm(true)}
				>
					Submit bid
				</button>
			)}
			{isSupplier && showForm && (
				<form
					className="space-y-5"
					onSubmit={handleSubmit}
					aria-busy={isUploading}
				>
					<div className="space-y-2">
						<label
							htmlFor="technical-proposal"
							className="text-sm font-medium"
						>
							Technical proposal
						</label>
						<Input
							id="technical-proposal"
							type="file"
							accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png"
							onChange={(event) => {
								setFile(event.currentTarget.files?.[0] ?? null);
								setValidationError(null);
							}}
							disabled={isUploading}
						/>
						<p className="text-xs text-muted-foreground">
							PDF, DOCX, XLSX, JPEG, or PNG. Maximum size: 50 MB.
						</p>
						{file && (
							<p className="text-sm text-muted-foreground">
								Selected: {file.name}
							</p>
						)}
					</div>

					<div className="space-y-2">
						<label
							htmlFor="bid-amount"
							className="text-sm font-medium"
						>
							Bid amount
						</label>
						<Input
							id="bid-amount"
							type="number"
							min="0"
							step="0.01"
							value={bidAmount}
							onChange={(event) => {
								setBidAmount(event.currentTarget.value);
								setValidationError(null);
							}}
							disabled={isUploading}
							placeholder="0.00"
							required
						/>
						<p className="text-xs text-muted-foreground">
							Enter your bid amount. It will be encrypted
							client-side before submission.
						</p>
					</div>

					{validationError && (
						<p role="alert" className="text-sm text-destructive">
							{validationError}
						</p>
					)}

					<div className="flex items-center justify-end gap-3 pt-2">
						<button
							type="button"
							onClick={() => setShowForm(false)}
							className={buttonVariants({ variant: "outline" })}
						>
							Cancel
						</button>
						<button
							type="submit"
							disabled={isUploading}
							className={buttonVariants()}
						>
							{isUploading ? "Submitting..." : "Submit bid"}
						</button>
					</div>
				</form>
			)}

			<ul className="space-y-2">
				{tenderBids.length === 0 && (
					<li className="rounded-xl border bg-card p-5 text-sm text-muted-foreground text-center">
						No bids at all.
					</li>
				)}
				{tenderBids.map((bid) => (
					<li
						key={bid.id}
						className="flex items-center justify-between gap-4 rounded-lg border bg-background px-4 py-3 cursor-pointer hover:bg-accent transition-colors"
					>
						<Link
							href={`/tenders/${tenderId}`}
							className="flex items-center justify-between gap-4 w-full"
						>
							<div className="min-w-0">
								<p className="truncate font-medium">
									{bid.supplierName ?? "Supplier"}
								</p>
								<p className="mt-1 text-sm text-muted-foreground">
									Tender #{tenderId}
								</p>
							</div>
							<span className="shrink-0 font-semibold text-primary">
								{bid.decryptedAmount
									? `$${bid.decryptedAmount}`
									: "—"}
							</span>
						</Link>
					</li>
				))}
			</ul>
		</div>
	);
}

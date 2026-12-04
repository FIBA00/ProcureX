"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { normalizeApiError } from "@/lib/api-error";
import {
	useGetPresignedUrlMutation,
	useSealBidMutation,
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

interface BidSubmissionVaultProps {
	tenderId: string;
}

export function BidSubmissionVault({ tenderId }: BidSubmissionVaultProps) {
	const [file, setFile] = useState<File | null>(null);
	const [encryptedFinancial, setEncryptedFinancial] = useState("");
	const [validationError, setValidationError] = useState<string | null>(null);
	const [isUploading, setIsUploading] = useState(false);
	const [getPresignedUrl] = useGetPresignedUrlMutation();
	const [sealBid] = useSealBidMutation();

	const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		const form = event.currentTarget;
		setValidationError(null);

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
		if (!encryptedFinancial.trim()) {
			setValidationError(
				"Provide the encrypted financial payload before submitting.",
			);
			return;
		}

		const toastId = toast.loading("Preparing sealed bid...");
		setIsUploading(true);

		try {
			const checksum = await createSha256(file);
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

			const receipt = await sealBid({
				tenderId,
				s3Key: signedUpload.fileKey,
				checksum,
				encryptedFinancial: encryptedFinancial.trim(),
			}).unwrap();

			toast.success(`Bid sealed. Receipt: ${receipt.bidId}`, {
				id: toastId,
			});
			setFile(null);
			setEncryptedFinancial("");
			form.reset();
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

	return (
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
					htmlFor="encrypted-financial"
					className="text-sm font-medium"
				>
					Encrypted financial payload
				</label>
				<textarea
					id="encrypted-financial"
					className="min-h-28 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-60"
					value={encryptedFinancial}
					onChange={(event) => {
						setEncryptedFinancial(event.currentTarget.value);
						setValidationError(null);
					}}
					placeholder="Paste ciphertext from the approved encryption tool"
					disabled={isUploading}
					required
				/>
				<p className="text-xs text-muted-foreground">
					Enter ciphertext created by your approved encryption tool.
					Do not enter plaintext financial details; this page does not
					encrypt them.
				</p>
			</div>

			{validationError && (
				<p role="alert" className="text-sm text-destructive">
					{validationError}
				</p>
			)}

			<Button type="submit" disabled={isUploading}>
				{isUploading ? "Uploading and sealing..." : "Seal bid"}
			</Button>
		</form>
	);
}

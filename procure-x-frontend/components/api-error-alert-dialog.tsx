"use client";

import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { ApiErrorBody } from "@/lib/api-error";

function titleFor(error: ApiErrorBody): string {
	switch (error.code) {
		case "NETWORK_ERROR":
			return "Connection problem";
		case "DUPLICATE_BID":
			return "Duplicate bid already submitted";
		case "UNAUTHORIZED":
			return "Session expired";
		case "FORBIDDEN":
			return "Not allowed";
		case "TENDER_NOT_FOUND":
			return "Tender not found";
		default:
			return "Something went wrong";
	}
}

type ApiErrorAlertDialogProps = {
	// null means closed. Pass the error to open it.
	error: ApiErrorBody | null;
	onClose: () => void;
};

export function ApiErrorAlertDialog({
	error,
	onClose,
}: ApiErrorAlertDialogProps) {
	return (
		<AlertDialog
			open={error !== null}
			// Radix calls this on Escape and on the close action.
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>
						{error ? titleFor(error) : ""}
					</AlertDialogTitle>
					<AlertDialogDescription>
						{error?.message}
						{error?.requestId && (
							<span className="mt-2 block text-xs text-muted-foreground">
								Reference: {error.requestId}
							</span>
						)}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogAction onClick={onClose}>OK</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}

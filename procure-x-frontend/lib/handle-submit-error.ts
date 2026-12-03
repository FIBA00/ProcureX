import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { toast } from "sonner";
import { normalizeApiError, type ApiErrorBody } from "@/lib/api-error";

type HandleSubmitErrorOptions<T extends FieldValues> = {
	setError: UseFormSetError<T>;
	// Called for errors that aren't field-levl or network-level, such as 409, 401
	// Pass the function that opens your AlertDialog
	onBlockingError?: (error: ApiErrorBody) => void;
};

// The one place that decides how a failed submit is shown to the user
export function handleSubmitError<T extends FieldValues>(
	error: unknown,
	{ setError, onBlockingError }: HandleSubmitErrorOptions<T>,
): void {
	const apiError = normalizeApiError(error);
	const fieldErrors = apiError.fieldErrors ?? {};

	// 1. validation errors belong next to the inputs
	if (Object.keys(fieldErrors).length > 0) {
		for (const [field, message] of Object.entries(fieldErrors)) {
			setError(field as Path<T>, { type: "server", message });
		}
		return;
	}

	// 2. Connection problems are transient, so a toast is enough
	if (apiError.code === "NETWORK_ERROR") {
		toast.error(
			"Network error. Please check your connection and try again.",
		);
		return;
	}

	// 3. Other errors are blocking, so we show an alert dialog
	if (onBlockingError) {
		onBlockingError(apiError);
		return;
	}

	// Fallback if no dialog handler is passed
	toast.error(apiError.message, {
		description: apiError.requestId
			? `Request ID: ${apiError.requestId}`
			: undefined,
	});
}

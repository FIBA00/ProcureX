import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { toast } from "sonner";
import { normalizeApiError } from "@/lib/api-error";

type HandleSubmitErrorOptions<T extends FieldValues> = {
	setError: UseFormSetError<T>;
	/**
	 * Backend error codes that belong under a specific input, for example
	 * `{ INVALID_CREDENTIALS: "password", EMAIL_ALREADY_EXISTS: "email" }`.
	 */
	codeToField?: Partial<Record<string, Path<T>>>;
};

// The one place that decides how a failed submit is shown to the user.
// Field errors from the backend go under the input; errors with no matching
// input fall back to a toast, so there is no modal to maintain.
export function handleSubmitError<T extends FieldValues>(
	error: unknown,
	{ setError, codeToField = {} }: HandleSubmitErrorOptions<T>,
): void {
	const apiError = normalizeApiError(error);
	const fieldErrors = apiError.fieldErrors ?? {};

	if (Object.keys(fieldErrors).length > 0) {
		for (const [field, message] of Object.entries(fieldErrors)) {
			setError(field as Path<T>, { type: "server", message });
		}
		return;
	}

	const field = codeToField[apiError.code];
	if (field) {
		setError(field, { type: "server", message: apiError.message });
		return;
	}

	toast.error(apiError.message);
}

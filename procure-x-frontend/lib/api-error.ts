export type ApiErrorBody = {
	code: string;
	message: string;
	fieldErrors?: Record<string, string>;
	requestId?: string;
};

const FALLBACK: ApiErrorBody = {
	code: "UNKOWN",
	message: "Something went wrong. Please try again later.",
};

const NETWORK: ApiErrorBody = {
	code: "NETWORK_ERROR",
	message:
		"Network error. Please check your internet connection and try again.",
};

type RtkError = { status: number | string; data?: unknown };

function isRktError(error: unknown): error is RtkError {
	return typeof error == "object" && error !== null && "status" in error;
}

// Turns any RTK Query error into the one shape the ui understands
export function normalizeApiError(error: unknown): ApiErrorBody {
	if (!isRktError(error)) return FALLBACK;

	// fetchBaseQuery uses this status when no response arrived at all
	if (error.status === "FETCH_ERROR") return NETWORK;

	const body = error.data as Partial<ApiErrorBody> | undefined;
	if (
		body &&
		typeof body.code === "string" &&
		typeof body.message === "string"
	) {
		return {
			code: body.code,
			message: body.message,
			fieldErrors: body.fieldErrors,
			requestId: body.requestId,
		};
	}

	return {
		...FALLBACK,
		code:
			typeof error.status === "number"
				? `HTTP_${error.status}`
				: FALLBACK.code,
	};
}

import {
	ArgumentsHost,
	Catch,
	ExceptionFilter,
	HttpException,
	Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { randomUUID } from 'crypto';

export interface ApiErrorResponse {
	code: string;
	message: string;
	fieldErrors?: Record<string, string[]>;
	requestId: string;
}

const CODE_BY_STATUS: Record<number, string> = {
	400: 'BAD_REQUEST',
	401: 'UNAUTHORIZED',
	403: 'FORBIDDEN',
	404: 'NOT_FOUND',
	409: 'CONFLICT',
	422: 'UNPROCESSABLE_ENTITY',
	500: 'INTERNAL_SERVER_ERROR',
};

const SAFE_MESSAGE_BY_STATUS: Record<number, string> = {
	400: 'The request could not be processed.',
	401: 'Please sign in again',
	403: "You don't have permission to access this resource.",
	404: 'The requested resource could not be found.',
	409: 'This conflicts with existing data.',
	422: 'The request could not be processed.',
	500: 'An unexpected error occurred on our side. Please try again later.',
};

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
	private readonly logger = new Logger(HttpExceptionFilter.name);

	/*
	 * This method is the central error handler for HTTP requests handled by NestJS.
	 * The `exception` parameter is typed as `unknown` because an application can
	 * throw many different values: a NestJS HttpException, a normal Error, or even
	 * a non-Error value. Treating it as unknown forces the code to check what it
	 * received before reading properties such as `stack`.
	 *
	 * The `host` parameter is supplied by NestJS and represents the current
	 * execution context. `switchToHttp()` changes that context to HTTP, after
	 * which `getRequest()` and `getResponse()` provide the Express request and
	 * response objects. The request is used to read request details and the
	 * response is used to send the final JSON error response.
	 *
	 * `HttpException` is NestJS's standard exception type for HTTP failures.
	 * `instanceof` checks whether the thrown value is one of these exceptions. If
	 * it is, `getStatus()` returns its HTTP status code and `getResponse()` returns
	 * its optional custom response body. For all other exceptions, this filter
	 * treats the failure as an internal server error with status 500.
	 *
	 * The request ID is reused when the caller provides an `x-request-id` header.
	 * This makes it possible to correlate frontend, backend, and proxy logs for
	 * the same request. If the header is absent, `randomUUID()` from Node's crypto
	 * module creates a new globally unique identifier. The `??` operator ensures
	 * that a generated ID is used when the header value is nullish.
	 *
	 * Custom application exceptions are expected to return an object containing a
	 * string `code`, a user-facing `message`, and optionally `fieldErrors`. The
	 * `hasCustomBody` check confirms that the response is an object and that it
	 * has a string error code before trusting it. Otherwise, the filter uses the
	 * safe, generic message and code defined in the lookup tables above. This
	 * avoids exposing unexpected internal exception details to clients.
	 *
	 * Server-side failures (status codes from 500 onward) are logged with the
	 * request ID, HTTP method, URL, status, and stack trace when one is available.
	 * `Logger.error()` records the failure for diagnostics while the response sent
	 * to the client remains intentionally safe and concise.
	 *
	 * The `body` object is the consistent API error format returned by this filter:
	 * - `code` identifies the error in a machine-readable way.
	 * - `message` provides a safe human-readable explanation.
	 * - `fieldErrors`, when present, contains validation messages grouped by field.
	 * - `requestId` lets the client reference the failure when contacting support.
	 *
	 * The spread expression for `fieldErrors` conditionally adds that property only
	 * when a validated custom response supplied it. Finally, Express's `status()`
	 * sets the HTTP status code and `json()` serializes and sends the body as JSON.
	 */
	catch(exception: unknown, host: ArgumentsHost): void {
		const ctx = host.switchToHttp();
		const req = ctx.getRequest<Request>();
		const res = ctx.getResponse<Response>();

		// Reuse the callers Id so frontend and backend logs match
		const requestId =
			((req.headers['x-request-id'] as string) || undefined) ??
			randomUUID();
		const status =
			exception instanceof HttpException ? exception.getStatus() : 500;

		// our own exceptions pass a  {code, message, fieldErrors? } object.
		const custom =
			exception instanceof HttpException
				? (exception.getResponse() as Partial<ApiErrorResponse>)
				: undefined;
		const hasCustomBody =
			typeof custom === 'object' &&
			custom !== null &&
			typeof custom.code === 'string';

		if (status >= 500) {
			this.logger.error(
				`RequestId: ${requestId} - ${req.method} ${req.url} - ${status} - ${exception instanceof Error ? exception.stack : String(exception)}`,
			);
		}

		const body: ApiErrorResponse = {
			code: hasCustomBody
				? custom!.code!
				: (CODE_BY_STATUS[status] ?? 'UNKNOWN_ERROR'),
			message: hasCustomBody
				? custom!.message!
				: (SAFE_MESSAGE_BY_STATUS[status] ?? 'Something went wrong'),
			...(hasCustomBody && custom!.fieldErrors
				? { fieldErrors: custom!.fieldErrors }
				: {}),
			requestId,
		};
		res.status(status).json(body);
	}
}

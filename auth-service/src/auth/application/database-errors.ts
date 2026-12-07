import { QueryFailedError } from 'typeorm/error/index.js';

export function isUniqueConstraintViolation(error: unknown): boolean {
	if (!(error instanceof QueryFailedError)) {
		return false;
	}

	const driverError: unknown = error.driverError;
	return (
		typeof driverError === 'object' &&
		driverError !== null &&
		'code' in driverError &&
		driverError.code === '23505'
	);
}

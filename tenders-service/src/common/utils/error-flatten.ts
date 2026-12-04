import type { ValidationError } from 'class-validator';

export default function toFieldErrors(
	errors: ValidationError[],
	prefix = '',
): Record<string, string> {
	const result: Record<string, string> = {};
	for (const error of errors) {
		const field = prefix ? `${prefix}.${error.property}` : error.property;
		if (error.constraints) {
			result[field] = Object.values(error.constraints).join(', ');
		}
		if (error.children?.length) {
			Object.assign(result, toFieldErrors(error.children, field));
		}
	}
	return result;
}

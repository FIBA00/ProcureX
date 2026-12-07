import {
	registerDecorator,
	type ValidationArguments,
	type ValidationOptions,
} from 'class-validator';

export function Match(
	property: string,
	validationOptions?: ValidationOptions,
): PropertyDecorator {
	return (target, propertyKey) => {
		registerDecorator({
			name: 'Match',
			target: target.constructor,
			propertyName: String(propertyKey),
			constraints: [property],
			options: validationOptions,
			validator: {
				validate(value: unknown, args: ValidationArguments) {
					const [relatedProperty] = args.constraints as [string];
					const object = args.object as Record<string, unknown>;
					return value === object[relatedProperty];
				},
			},
		});
	};
}

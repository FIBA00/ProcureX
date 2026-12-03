import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { UserRole } from './roles.decorator.js';

export interface JwtPayload {
	sub: string;
	email: string;
	role: UserRole;
	orgId?: string;
}

export const CurrentUser = createParamDecorator(
	(data: keyof JwtPayload | undefined, ctx: ExecutionContext) => {
		const request = ctx.switchToHttp().getRequest();
		const user = request.user as JwtPayload;
		return data ? user?.[data] : user;
	},
);

import type { Reflector } from '@nestjs/core';
import { ROLES_KEY, type UserRole } from '../decorators/roles.decorator.js';
import {
	ForbiddenException,
	Injectable,
	type CanActivate,
	type ExecutionContext,
} from '@nestjs/common';
import type { JwtPayload } from '../decorators/current-user.decorator.js';


@Injectable()
export class RolesGuard implements CanActivate {
	constructor(private readonly reflector: Reflector) {}

	canActivate(context: ExecutionContext): boolean {
		const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
			ROLES_KEY,
			[context.getHandler(), context.getClass()],
		);

		if (!requiredRoles || requiredRoles.length === 0) {
			return true;
		}
		const { user } = context.switchToHttp().getRequest();
		const jwtUser = user as JwtPayload;

		if (!jwtUser || !jwtUser.role) {
			throw new ForbiddenException(
				'Access denied: Missing user claims context or role information.',
			);
		}
		const hasRole = requiredRoles.includes(jwtUser.role);
		if (!hasRole) {
			throw new ForbiddenException(
				'Access denied: User does not have the required role.',
			);
		}

		return true;
	}
}

import { SetMetadata } from '@nestjs/common';

export enum UserRole {
	ProcurementOfficer = 'procurement_officer',
	Supplier = 'supplier',
	Admin = 'admin',
}

export const ROLES_KEY = 'roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

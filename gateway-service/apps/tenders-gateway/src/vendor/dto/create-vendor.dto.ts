import {
	IsEmail,
	IsEnum,
	IsNotEmpty,
	IsOptional,
	IsString,
	MaxLength,
	MinLength,
} from 'class-validator';

import { VendorType } from '../entities/vendor.entity.js';
import { UserRole } from '../../auth/enums/user-roles.enum.js';

export class CreateVendorDto {
	@IsEnum(VendorType)
	vendorType!: VendorType;

	@IsString()
	@IsOptional()
	@MaxLength(120)
	fullName?: string;

	@IsString()
	@IsOptional()
	@MaxLength(120)
	legalCompanyName?: string;

	@IsString()
	@IsNotEmpty()
	@MinLength(10)
	@MaxLength(10)
	taxIdentificationNumber!: string;

	@IsEmail()
	email!: string;

	@IsString()
	@IsNotEmpty()
	@MaxLength(20)
	phoneNumber!: string;
}

export class VendorResponseDto {
	id!: string;
	name!: string;
	email!: string;
	role!: UserRole;
	label: 'vendor' | 'officer';
	vendorType!: VendorType | null;
	legalCompanyName!: string | null;
	fullName!: string | null;
	taxIdentificationNumber!: string;
	phoneNumber!: string | null;
	status!: string;
	submittedAt!: string;
	userId!: string;
}

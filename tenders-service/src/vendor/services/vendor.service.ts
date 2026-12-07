import {
	Injectable,
	NotFoundException,
	ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { VendorEntity, VendorStatus } from '../entities/vendor.entity.js';
import { CreateVendorDto, VendorResponseDto } from '../dto/create-vendor.dto.js';
import { UserRole } from '../../auth/enums/user-roles.enum.js';

@Injectable()
export class VendorService {
	constructor(
		@InjectRepository(VendorEntity)
		private readonly vendors: Repository<VendorEntity>,
	) {}

	async createVendor(
		userId: string,
		dto: CreateVendorDto,
	): Promise<VendorResponseDto> {
		const existing = await this.vendors.findOne({
			where: { email: dto.email },
		});
		if (existing) {
			throw new ForbiddenException({
				code: 'VENDOR_EMAIL_EXISTS',
				message: 'A vendor with this email already exists',
			});
		}

		const vendor = this.vendors.create({
			userId,
			vendorType: dto.vendorType,
			fullName: dto.fullName ?? null,
			legalCompanyName: dto.legalCompanyName ?? null,
			taxIdentificationNumber: dto.taxIdentificationNumber,
			email: dto.email,
			phoneNumber: dto.phoneNumber,
			status: VendorStatus.Pending,
		});

		const saved = await this.vendors.save(vendor);
		return this.toVendorResponse(saved);
	}

	async getVendors(): Promise<VendorResponseDto[]> {
		const vendors = await this.vendors.find({
			order: { submittedAt: 'DESC' },
		});
		return vendors.map((vendor) => this.toVendorResponse(vendor));
	}

	async getVendorById(id: string): Promise<VendorResponseDto> {
		const vendor = await this.vendors.findOne({ where: { id } });
		if (!vendor) {
			throw new NotFoundException(`Vendor with ID ${id} not found`);
		}
		return this.toVendorResponse(vendor);
	}

	private toVendorResponse(vendor: VendorEntity): VendorResponseDto {
		return {
			id: vendor.id,
			name: vendor.fullName ?? vendor.legalCompanyName ?? '',
			email: vendor.email,
			role: UserRole.Supplier,
			label: 'vendor',
			vendorType: vendor.vendorType,
			legalCompanyName: vendor.legalCompanyName,
			fullName: vendor.fullName,
			taxIdentificationNumber: vendor.taxIdentificationNumber,
			phoneNumber: vendor.phoneNumber,
			status: vendor.status,
			submittedAt: vendor.submittedAt.toISOString(),
			userId: vendor.userId,
		};
	}

}

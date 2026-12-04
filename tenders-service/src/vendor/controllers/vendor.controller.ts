import {
	Body,
	Controller,
	Get,
	Post,
	UseGuards,
	HttpCode,
	HttpStatus,
} from '@nestjs/common';
import type { JwtPayload } from '../../auth/auth.types.js';
import { CurrentUser } from '../../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { Roles, UserRole } from '../../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { VendorService } from '../services/vendor.service.js';
import { CreateVendorDto } from '../dto/create-vendor.dto.js';

@Controller({ path: 'vendors', version: '1' })
@UseGuards(JwtAuthGuard, RolesGuard)
export class VendorsController {
	constructor(private readonly vendorService: VendorService) {}

	@Get()
	@Roles(UserRole.ProcurementOfficer, UserRole.Admin)
	@HttpCode(HttpStatus.OK)
	async getVendors() {
		return this.vendorService.getVendors();
	}

	@Post()
	@Roles(UserRole.Supplier, UserRole.ProcurementOfficer, UserRole.Admin)
	@HttpCode(HttpStatus.CREATED)
	async createVendor(
		@Body() dto: CreateVendorDto,
		@CurrentUser() user: JwtPayload,
	) {
		return this.vendorService.createVendor(user.sub, dto);
	}
}

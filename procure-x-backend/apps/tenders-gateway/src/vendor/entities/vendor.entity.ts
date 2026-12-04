import {
	Column,
	CreateDateColumn,
	Entity,
	PrimaryGeneratedColumn,
} from 'typeorm';

export enum VendorType {
	Individual = 'INDIVIDUAL',
	Company = 'COMPANY',
}

export enum VendorStatus {
	Pending = 'pending',
	Approved = 'approved',
	Rejected = 'rejected',
}

@Entity({ name: 'vendors' })
export class VendorEntity {
	@PrimaryGeneratedColumn('uuid')
	id!: string;

	@Column({ type: 'uuid', name: 'user_id' })
	userId!: string;

	@Column({
		type: 'enum',
		enum: VendorType,
		default: VendorType.Individual,
		name: 'vendor_type',
	})
	vendorType!: VendorType;

	@Column({ type: 'varchar', length: 120, nullable: true, name: 'full_name' })
	fullName!: string | null;

	@Column({
		type: 'varchar',
		length: 120,
		nullable: true,
		name: 'legal_company_name',
	})
	legalCompanyName!: string | null;

	@Column({ type: 'varchar', length: 10, name: 'tax_identification_number' })
	taxIdentificationNumber!: string;

	@Column({ type: 'varchar', length: 255, unique: true })
	email!: string;

	@Column({ type: 'varchar', length: 20, name: 'phone_number' })
	phoneNumber!: string;

	@Column({
		type: 'enum',
		enum: VendorStatus,
		default: VendorStatus.Pending,
		name: 'status',
	})
	status!: VendorStatus;

	@CreateDateColumn({ type: 'timestamptz', name: 'submitted_at' })
	submittedAt!: Date;
}

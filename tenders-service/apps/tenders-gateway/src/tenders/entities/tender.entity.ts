import {
	Column,
	CreateDateColumn,
	Entity,
	Index,
	OneToMany,
	PrimaryGeneratedColumn,
	VersionColumn,
} from 'typeorm';

import { BidEntity } from './bid.entity.js';

export enum TenderStatus {
	Draft = 'DRAFT',
	Published = 'PUBLISHED',
	Sealed = 'SEALED',
	Closed = 'CLOSED',
	TechOpened = 'TECH_OPENED',
	FinOpened = 'FIN_OPENED',
	Awarded = 'AWARDED',
	Cancelled = 'CANCELLED',
}

@Entity({ name: 'tenders' })
export class TenderEntity {
	@PrimaryGeneratedColumn('uuid')
	id: string;

	@Column({ type: 'varchar', length: 255 })
	title: string;

	@Index('idx_tenders_ref_number', { unique: true })
	@Column({ type: 'varchar', length: 255, name: 'reference_number' })
	referenceNumber: string;

	// Exact 18-digit precision, 4 decimal places for currency safety
	@Column({
		type: 'numeric',
		precision: 18,
		scale: 4,
		name: 'estimated_budget',
	})
	estimatedBudget: string;

	@Column({
		type: 'enum',
		enum: TenderStatus,
		default: TenderStatus.Draft,
	})
	status: TenderStatus;

	// Statutory deadline: stored strictly as timestampz in UTC
	@Column({ type: 'timestamptz', name: 'closing_at' })
	closingAt: Date;

	@Column({ type: 'uuid', name: 'procurement_officer_id' })
	procurementOfficerId: string;

	// Optmistic locking version counter to pervent concurrent overwrite races
	@VersionColumn()
	version: number;

	@OneToMany(() => BidEntity, (bid) => bid.tenderId)
	bids: BidEntity[];

	@CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
	createdAt: Date;

	@CreateDateColumn({ type: 'timestamptz', name: 'updated_at' })
	updatedAt: Date;
}

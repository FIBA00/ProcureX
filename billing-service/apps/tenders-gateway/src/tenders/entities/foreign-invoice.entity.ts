import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'foreign_invoices', synchronize: false })
export class ForeignInvoicesEntity {
	@PrimaryColumn('uuid')
	id: string;

	@Column({ type: 'uuid', name: 'tender_id' })
	tenderId: string;

	@Column({ type: 'numeric', precision: 18, scale: 4 })
	amount: string;

	@Column({ type: 'varchar', length: 50 })
	status: string;

	@Column({ type: 'timestamptz', nullable: true, name: 'paid_at' })
	paidAt?: Date;

	@Column({ type: 'timestamptz', name: 'created_at' })
	createdAt: Date;
}

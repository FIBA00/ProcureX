import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';
import { UserRole } from '../enums/user-roles.enum.js';

@Entity('users')
export class User {
	@PrimaryGeneratedColumn('uuid')
	id!: string;

	@Column({ unique: true })
	email!: string;

	// Select: false keeps the hash out of normal queries by default
	@Column({ select: false })
	passwordHash!: string;

	@Column({ type: 'varchar', select: false, nullable: true })
	refreshTokenHash!: string | null;

	@Column({ select: false, nullable: true, type: 'timestamp' })
	refreshTokenExpiresAt!: Date | null;

	@Column({
		type: 'enum',
		enum: UserRole,
		default: UserRole.ProcurementOfficer,
	})
	role!: UserRole;
}

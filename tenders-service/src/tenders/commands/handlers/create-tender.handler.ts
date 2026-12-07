import { ConflictException } from '@nestjs/common';
import { CommandHandler } from '@nestjs/cqrs';
import type { ICommandHandler } from '@nestjs/cqrs';
import { DataSource, QueryFailedError } from 'typeorm';

import { TenderEntity, TenderStatus } from '../../entities/tender.entity.js';
import { CreateTenderCommand } from '../impl/tender.commands.js';

@CommandHandler(CreateTenderCommand)
export class CreateTenderHandler implements ICommandHandler<CreateTenderCommand> {
	constructor(private readonly dataSource: DataSource) {}

	async execute(command: CreateTenderCommand) {
		const tender = this.dataSource.manager.create(TenderEntity, {
			title: command.title,
			referenceNumber: command.referenceNumber,
			estimatedBudget: command.estimatedBudget,
			closingAt: command.closingAt,
			procurementOfficerId: command.officeId,
			status: TenderStatus.Draft,
		});

		try {
			const savedTender = await this.dataSource.manager.save(tender);
			return {
				id: savedTender.id,
				referenceNumber: savedTender.referenceNumber,
			};
		} catch (error) {
			if (
				error instanceof QueryFailedError &&
				error.driverError.code === '23505' &&
				error.driverError.constraint === 'idx_tenders_ref_number'
			) {
				throw new ConflictException(
					'A tender with this reference number already exists.',
				);
			}
			throw error;
		}
	}
}

import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import { DataSource } from 'typeorm';

import { ViewRefresherService } from '../../../tenders/tasks/view-refresher.task.js';
import { TenderEntity, TenderStatus } from '../../entities/tender.entity.js';
import { CloseTenderCommand } from '../impl/tender.commands.js';

@CommandHandler(CloseTenderCommand)
export class CloseTenderHandler implements ICommandHandler<CloseTenderCommand> {
	constructor(
		private readonly dataSource: DataSource,
		private readonly viewRefresher: ViewRefresherService,
	) {}

	async execute(command: CloseTenderCommand) {
		const { tenderId, officerId } = command;

		return this.dataSource.transaction(async (manager) => {
			const tender = await manager.findOne(TenderEntity, {
				where: { id: tenderId },
			});
			if (!tender) {
				throw new NotFoundException(
					`Tender with ID ${tenderId} not found`,
				);
			}

			if (tender.status !== TenderStatus.Published) {
				throw new BadRequestException(
					`Only PUBLISHED tenders can be sealed. Current status: ${tender.status}`,
				);
			}

			tender.status = TenderStatus.Sealed;
			await manager.save(TenderEntity, tender);
			await this.viewRefresher.refreshTenderAnalytics();

			return {
				tenderId: tender.id,
				status: tender.status,
				sealedBy: officerId,
				sealedAt: new Date(),
			};
		});
	}
}

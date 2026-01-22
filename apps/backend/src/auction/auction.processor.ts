import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { AuctionService } from './auction.service';
import { Types } from 'mongoose';
import { AUCTION_QUEUE, FINALIZE_JOB } from './constants';

@Processor(AUCTION_QUEUE)
export class AuctionProcessor extends WorkerHost {
  constructor(private readonly auctionService: AuctionService) {
    super();
  }

  async process(job: Job<{ auctionId: string; roundIndex: number }>): Promise<void> {
    if (job.name !== FINALIZE_JOB) return;
    const auctionId = new Types.ObjectId(job.data.auctionId);
    await this.auctionService.finalizeRoundJob(auctionId, job.data.roundIndex);
  }
}

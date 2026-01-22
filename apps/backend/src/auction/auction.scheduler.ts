import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { AUCTION_QUEUE, FINALIZE_JOB } from './constants';

@Injectable()
export class AuctionScheduler {
  constructor(@InjectQueue(AUCTION_QUEUE) private readonly queue: Queue) {}

  async scheduleFinalize(auctionId: string, round: number, delayMs: number) {
    const delay = Math.max(0, delayMs);
    const jobId = `finalize:${auctionId}:${round}`;
    const existing = await this.queue.getJob(jobId);
    if (existing) return;
    await this.queue.add(
      FINALIZE_JOB,
      { auctionId, roundIndex: round },
      {
        jobId,
        delay,
        removeOnComplete: true,
        removeOnFail: true,
        attempts: 5,
        backoff: { type: 'exponential', delay: 1000 },
      },
    );
  }
}

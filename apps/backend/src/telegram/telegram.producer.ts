import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { TelegramPayload } from './dto/telegram.types';

@Injectable()
export class TelegramProducer {
  constructor(@InjectQueue('telegram') private readonly queue: Queue) {}

  private get enabled() {
    return (process.env.ENABLE_TELEGRAM_NOTIFICATIONS || 'false').toLowerCase() === 'true';
  }

  async notifyUser(tgId: string, type: TelegramPayload['type'], payload: any) {
    if (!this.enabled) return;
    await this.queue.add(
      'notify-user',
      { tgId, type, payload },
      { attempts: 5, backoff: { type: 'exponential', delay: 1000 } },
    );
  }

  async broadcastAuctionStart(auctionId: string) {
    if (!this.enabled) return;
    await this.queue.add(
      'broadcast-auction-start',
      { auctionId },
      { attempts: 3, removeOnComplete: true },
    );
  }

  async broadcastChunk(auctionId: string, tgIds: string[]) {
    if (!this.enabled) return;
    if (!tgIds.length) return;
    await this.queue.add(
      'broadcast-chunk',
      { auctionId, tgIds },
      { attempts: 3, backoff: { type: 'fixed', delay: 1000 }, removeOnComplete: true },
    );
  }
}

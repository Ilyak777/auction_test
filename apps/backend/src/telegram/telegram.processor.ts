import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { TelegramService } from './telegram.service';
import { TelegramTemplates } from './telegram.templates';
import { UsersService } from '../users/users.service';
import { TelegramProducer } from './telegram.producer';
import { TelegramPayload } from './dto/telegram.types';

@Processor('telegram')
export class TelegramProcessor extends WorkerHost {
  constructor(
    private readonly service: TelegramService,
    private readonly users: UsersService,
    private readonly producer: TelegramProducer,
  ) {
    super();
  }

  async process(job: Job<any>): Promise<void> {
    switch (job.name) {
      case 'notify-user':
        return this.handleNotify(job as Job<TelegramPayload>);
      case 'broadcast-auction-start':
        return this.handleBroadcastStart(job as Job<{ auctionId: string }>);
      case 'broadcast-chunk':
        return this.handleBroadcastChunk(job as Job<{ auctionId: string; tgIds: string[] }>);
      default:
        return;
    }
  }

  private async handleNotify(job: Job<{ tgId: string; type: string; payload: any }>) {
    try {
      const { tgId, type, payload } = job.data;
      let text = '';
      switch (type) {
        case 'WIN':
          text = TelegramTemplates.youWon(payload?.title || 'аукционе', payload?.round);
          break;
        case 'ROUND_FINISHED':
          // если есть список winners и tgId победителя, не дублируем win+round messages
          if (payload?.winnerTgIds && Array.isArray(payload.winnerTgIds) && payload.winnerTgIds.includes(tgId)) {
            text = '';
          } else {
            text = TelegramTemplates.roundFinished(payload?.title || 'аукционе', payload?.round ?? 0);
          }
          break;
        case 'OUTBID':
          text = TelegramTemplates.outbid(payload?.title || 'аукционе', payload?.round);
          break;
        case 'AUCTION_FINISHED':
          text = TelegramTemplates.auctionFinished(payload?.title || 'аукционе');
          break;
        default:
          text = payload?.text || '';
      }
      if (text) {
        await this.service.sendMessage(tgId, text);
      }
    } catch (err: any) {
      if (String(err?.message || '').includes('403')) {
        await this.users.markTelegramBlocked(job.data.tgId);
      }
      throw err;
    }
  }

  private async handleBroadcastStart(job: Job<{ auctionId: string }>) {
    const chunkSize = Number(process.env.TELEGRAM_BROADCAST_CHUNK || 1000);
    let lastId: string | undefined;
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const rows = await this.users.fetchTelegramChunk(lastId, chunkSize);
      if (!rows.length) break;
      const tgIds = rows.map((r: any) => r.tgId).filter(Boolean);
      if (tgIds.length) {
        await this.producer.broadcastChunk(job.data.auctionId, tgIds);
      }
      lastId = rows[rows.length - 1]._id.toString();
    }
  }

  private async handleBroadcastChunk(job: Job<{ auctionId: string; tgIds: string[] }>) {
    const text = TelegramTemplates.auctionStarted(job.data.auctionId);
    for (const tgId of job.data.tgIds) {
      await this.producer.notifyUser(tgId, 'BROADCAST', { text });
    }
  }
}

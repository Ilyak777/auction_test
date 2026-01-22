import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server } from 'socket.io';
import { RedisPubSubService } from '../redis/redis-pubsub.service';
import { FinanceService } from '../finance/finance.service';
import { Types } from 'mongoose';

@WebSocketGateway({ cors: { origin: true, credentials: true } })
export class WalletGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private subscribed = false;

  constructor(
    private readonly pubsub: RedisPubSubService,
    private readonly financeService: FinanceService,
  ) {}

  handleConnection(client: any) {
    const userId = client.handshake.query.userId;
    if (!this.subscribed) {
      this.subscribed = true;
      this.bootstrapSubscriber();
    }
    if (userId) {
      client.join(`wallet:${userId}`);
      setImmediate(() => this.pushSnapshot(String(userId)));
    }
  }

  handleDisconnect(client: any) {
    client.leaveAll();
  }

  private bootstrapSubscriber() {
    this.pubsub.subscribe('wallet:update:*', (payload, channel) => {
      const userId = channel.split(':').pop();
      if (!userId) return;
      this.server.to(`wallet:${userId}`).emit('wallet:update', payload);
    });
  }

  private async pushSnapshot(userId: string) {
    try {
      const wallet = await this.financeService.ensureWallet(new Types.ObjectId(userId));
      if (wallet) {
        const payload = { balance: wallet.balance, reserved: wallet.reserved };
        await this.pubsub.publish(`wallet:update:${userId}`, payload);
        this.server.to(`wallet:${userId}`).emit('wallet:update', payload);
      }
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error('WalletGateway pushSnapshot error', e);
    }
  }
}

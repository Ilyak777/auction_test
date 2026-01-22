import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server } from 'socket.io';
import { RedisPubSubService } from '../redis/redis-pubsub.service';
import { AuctionService } from '../auction/auction.service';

@WebSocketGateway({ cors: { origin: true, credentials: true } })
export class AuctionGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;
  private subscribed = false;

  constructor(
    private readonly pubsub: RedisPubSubService,
    private readonly auctionService: AuctionService,
  ) {}

  handleConnection(client: any) {
    const auctionId = client.handshake.query.auctionId;
    if (auctionId) {
      client.join(`auction:${auctionId}`);
    }
    setImmediate(() => this.sendSnapshot(client));
    if (!this.subscribed) {
      this.subscribed = true;
      this.bootstrapSubscriber();
    }
  }

  handleDisconnect(client: any) {
    client.leaveAll();
  }

  private bootstrapSubscriber() {
    this.pubsub.subscribe('auction:update:*', (payload, channel) => {
      const auctionId = channel.split(':').pop();
      if (!auctionId) return;
      this.server.to(`auction:${auctionId}`).emit('auction:update', payload);
    });
  }

  private async sendSnapshot(client: any) {
    try {
      const snapshot = await this.auctionService.getSnapshot();
      client.emit('auction:list', snapshot);
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error('AuctionGateway snapshot error', e);
    }
  }
}

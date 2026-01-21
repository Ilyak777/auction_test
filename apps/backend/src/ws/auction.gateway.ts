import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Inject, OnModuleInit } from '@nestjs/common';
import { Server } from 'socket.io';
import { RedisClientType } from 'redis';
import { REDIS_CLIENT } from '../database/redis.constants';

@WebSocketGateway({ cors: { origin: '*' } })
export class AuctionGateway implements OnGatewayConnection, OnGatewayDisconnect, OnModuleInit {
  @WebSocketServer()
  server!: Server;

  private subscriber!: RedisClientType;

  constructor(@Inject(REDIS_CLIENT) private readonly redis: RedisClientType) {}

  async onModuleInit() {
    try {
      if (!this.redis.isOpen) {
        return;
      }
      this.subscriber = this.redis.duplicate();
      await this.subscriber.connect();
      await this.subscriber.pSubscribe('auction:update:*', (message, channel) => {
        const auctionId = channel.split(':').pop();
        this.server.to(`auction:${auctionId}`).emit('auction:update', JSON.parse(message));
      });
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error('AuctionGateway redis pubsub init failed', e);
    }
  }

  handleConnection(client: any) {
    const auctionId = client.handshake.query.auctionId;
    if (auctionId) {
      client.join(`auction:${auctionId}`);
    }
  }

  handleDisconnect(client: any) {
    client.leaveAll();
  }
}

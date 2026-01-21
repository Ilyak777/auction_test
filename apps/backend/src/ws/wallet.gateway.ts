import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Inject, OnModuleInit } from '@nestjs/common';
import { Server } from 'socket.io';
import { RedisClientType, createClient } from 'redis';
import { REDIS_CLIENT } from '../database/redis.constants';

@WebSocketGateway({ cors: { origin: '*' } })
export class WalletGateway implements OnGatewayConnection, OnGatewayDisconnect, OnModuleInit {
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
      await this.subscriber.pSubscribe('wallet:update:*', (message, channel) => {
        const userId = channel.split(':').pop();
        this.server.to(`wallet:${userId}`).emit('wallet:update', JSON.parse(message));
      });
    } catch (e) {
      // fail-soft: if Redis pubsub unavailable, do not block app start
      // eslint-disable-next-line no-console
      console.error('WalletGateway redis pubsub init failed', e);
    }
  }

  handleConnection(client: any) {
    const userId = client.handshake.query.userId;
    if (userId) {
      client.join(`wallet:${userId}`);
    }
  }

  handleDisconnect(client: any) {
    client.leaveAll();
  }
}

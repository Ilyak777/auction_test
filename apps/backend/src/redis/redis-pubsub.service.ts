import { Injectable, OnModuleInit, OnModuleDestroy, Inject } from '@nestjs/common';
import { RedisClientType } from 'redis';
import { REDIS_CLIENT } from '../database/redis.constants';

@Injectable()
export class RedisPubSubService implements OnModuleInit, OnModuleDestroy {
  private publisher!: RedisClientType;
  private subscriber!: RedisClientType;

  constructor(
    @Inject(REDIS_CLIENT)
    private readonly redis: RedisClientType,
  ) {}

  async onModuleInit() {
    this.publisher = this.redis.duplicate();
    this.subscriber = this.redis.duplicate();

    await Promise.all([
      this.publisher.connect(),
      this.subscriber.connect(),
    ]);

    console.log('Redis Pub/Sub ready');
  }

  async onModuleDestroy() {
    await Promise.allSettled([
      this.publisher?.quit(),
      this.subscriber?.quit(),
    ]);
  }

  async publish(channel: string, payload: any) {
    const message = typeof payload === 'string'
      ? payload
      : JSON.stringify(payload);

    return this.publisher.publish(channel, message);
  }

  async subscribe(
    pattern: string,
    handler: (payload: any, channel: string) => void,
  ) {
    await this.subscriber.pSubscribe(pattern, (message, channel) => {
      let parsed: any = message;
      try {
        parsed = JSON.parse(message);
      } catch {}
      handler(parsed, channel);
    });
  }
}

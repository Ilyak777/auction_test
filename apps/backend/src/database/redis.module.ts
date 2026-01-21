import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { createClient, RedisClientType } from 'redis';
import { REDIS_CLIENT } from './redis.constants';

const createMockRedis = (): RedisClientType => {
  const noop = async () => undefined;
  const mock: any = {
    isOpen: false,
    connect: noop,
    quit: noop,
    disconnect: noop,
    get: async () => null,
    set: noop,
    publish: async () => 0,
    pSubscribe: noop,
    duplicate: () => mock,
  };
  return mock as RedisClientType;
};

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: REDIS_CLIENT,
      useFactory: async (config: ConfigService) => {
        const url =
          config.get<string>('REDIS_URL') ??
          `redis://${config.get<string>('REDIS_HOST', '127.0.0.1')}:${config.get<number>('REDIS_PORT', 6379)}`;
        try {
          const client = createClient({
            url,
            socket: {
              reconnectStrategy: () => false,
              connectTimeout: 1000,
            },
          });
          client.on('error', (err) => console.error('Redis Client Error', err));
          if (!client.isOpen) {
            await client.connect();
          }
          return client;
        } catch (err) {
          console.error('Redis connect failed, using mock client', err);
          return createMockRedis();
        }
      },
      inject: [ConfigService],
    },
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule {}

import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { createClient, RedisClientType } from 'redis';
import { REDIS_CLIENT } from './redis.constants';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: REDIS_CLIENT,
      useFactory: (config: ConfigService) => {
        const url =
          config.get<string>('REDIS_URL') ||
          `redis://${config.get<string>('REDIS_HOST') ?? 'host.docker.internal'}:${
            config.get<number>('REDIS_PORT') ?? 6379
          }`;

        const client = createClient({
          url,
          disableOfflineQueue: true,
          socket: {
            connectTimeout: 1000,
            reconnectStrategy: () => 1000,
          },
        });

        client.on('error', (err) => console.error('Redis Client Error', err));

        setImmediate(() => {
          client
            .connect()
            .then(() => console.log(`Redis connected to ${url}`))
            .catch((err) => console.error(`Redis connect failed to ${url}`, err?.message ?? err));
        });

        return client;
      },
      inject: [ConfigService],
    },
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule {}

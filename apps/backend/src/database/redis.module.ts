import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { createClient } from 'redis';
import { REDIS_CLIENT } from './redis.constants';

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
        const client = createClient({ url });
        client.on('error', (err) => console.error('Redis Client Error', err));
        if (!client.isOpen) {
          await client.connect();
        }
        return client;
      },
      inject: [ConfigService],
    },
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule {}

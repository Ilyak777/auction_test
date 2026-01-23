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
      useFactory: async (config: ConfigService) => {
        const url = `redis://${config.get('REDIS_HOST')}:${config.get('REDIS_PORT')}`;

const client = createClient({
  url,
  socket: {
    reconnectStrategy: retries => Math.min(retries * 100, 2000),
  },
});

await client.connect();

        return client;
      },
      inject: [ConfigService],
    },
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule {}

import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';

const defaultQueueName = process.env.DEFAULT_QUEUE ?? 'jobs';

@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.get<string>('redis.host'),
          port: config.get<number>('redis.port'),
          password: config.get<string>('redis.password') || undefined,
        },
        prefix: config.get<string>('queue.prefix'),
      }),
      inject: [ConfigService],
    }),
    BullModule.registerQueueAsync({
      name: defaultQueueName,
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        name: config.get<string>('queue.defaultQueue'),
      }),
      inject: [ConfigService],
    }),
  ],
  exports: [BullModule],
})
export class QueueModule {}

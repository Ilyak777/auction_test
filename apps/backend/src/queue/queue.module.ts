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
      host: config.get('REDIS_HOST'),
      port: config.get('REDIS_PORT'),
    },
    prefix: config.get('QUEUE_PREFIX'),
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

import { Module, forwardRef } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TelegramService } from './telegram.service';
import { TelegramProducer } from './telegram.producer';
import { TelegramProcessor } from './telegram.processor';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    BullModule.registerQueueAsync({
      name: 'telegram',
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.get<string>('redis.host'),
          port: config.get<number>('redis.port'),
          password: config.get<string>('redis.password') || undefined,
        },
        prefix: config.get<string>('queue.prefix'),
        limiter: {
          max: Number(process.env.TELEGRAM_RATE_MAX ?? 15),
          duration: 1000,
        },
      }),
      inject: [ConfigService],
    }),
    forwardRef(() => UsersModule),
  ],
  providers: [TelegramService, TelegramProducer, TelegramProcessor],
  exports: [TelegramProducer, TelegramService],
})
export class TelegramModule {}

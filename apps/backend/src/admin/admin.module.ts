import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { FinanceModule } from '../finance/finance.module';
import { AuctionModule } from '../auction/auction.module';
import { LoadTestModule } from '../load-test/load-test.module';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';

@Module({
  imports: [
    AuthModule,
    UsersModule,
    FinanceModule,
    AuctionModule,
    LoadTestModule,
    ConfigModule,
    BullModule.registerQueueAsync({
      name: 'auction',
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
  ],
  controllers: [AdminController],
})
export class AdminModule {}

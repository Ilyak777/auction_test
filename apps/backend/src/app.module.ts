import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import * as path from 'path';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import appConfig from './config/app.config';
import mongoConfig from './config/mongo.config';
import queueConfig from './config/queue.config';
import redisConfig from './config/redis.config';
import { validationSchema } from './config/env.validation';
import { HealthModule } from './health/health.module';
import { QueueModule } from './queue/queue.module';
import { MongoModule } from './database/mongo.module';
import { RedisModule } from './database/redis.module';
import { TxTestModule } from './tx-test/tx-test.module';
import { AuthModule } from './auth/auth.module';
import { WalletModule } from './wallet/wallet.module';
import { LedgerModule } from './ledger/ledger.module';
import { FinanceModule } from './finance/finance.module';
import { WsModule } from './ws/ws.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        path.resolve(process.cwd(), '.env'),
        path.resolve(__dirname, '..', '.env'),
        path.resolve(__dirname, '..', '..', '..', '.env'),
      ],
      load: [appConfig, mongoConfig, redisConfig, queueConfig],
      validationSchema,
    }),
    MongoModule,
    RedisModule,
    QueueModule,
    HealthModule,
    TxTestModule,
    AuthModule,
    WalletModule,
    LedgerModule,
    FinanceModule,
    WsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

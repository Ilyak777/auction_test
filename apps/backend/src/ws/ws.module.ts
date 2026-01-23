import { Module } from '@nestjs/common';
import { WalletGateway } from './wallet.gateway';
import { AuctionGateway } from './auction.gateway';
import { RedisPubSubModule } from '../redis/redis-pubsub.module';
import { ConfigModule } from '@nestjs/config';
import { FinanceModule } from '../finance/finance.module';
import { AuctionModule } from '../auction/auction.module';
import { LoadTestModule } from '../load-test/load-test.module';
import { LoadTestGateway } from './loadtest.gateway';

@Module({
  imports: [ConfigModule, RedisPubSubModule, FinanceModule, AuctionModule, LoadTestModule],
  providers: [WalletGateway, AuctionGateway, LoadTestGateway],
})
export class WsModule {}

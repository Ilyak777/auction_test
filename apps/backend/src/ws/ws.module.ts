import { Module } from '@nestjs/common';
import { WalletGateway } from './wallet.gateway';
import { AuctionGateway } from './auction.gateway';
import { RedisPubSubModule } from '../redis/redis-pubsub.module';
import { ConfigModule } from '@nestjs/config';
import { FinanceModule } from '../finance/finance.module';
import { AuctionModule } from '../auction/auction.module';

@Module({
  imports: [ConfigModule, RedisPubSubModule, FinanceModule, AuctionModule],
  providers: [WalletGateway, AuctionGateway],
})
export class WsModule {}

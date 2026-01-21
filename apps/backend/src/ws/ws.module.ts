import { Module } from '@nestjs/common';
import { WalletGateway } from './wallet.gateway';
import { AuctionGateway } from './auction.gateway';
import { RedisModule } from '../database/redis.module';

@Module({
  imports: [RedisModule],
  providers: [WalletGateway, AuctionGateway],
})
export class WsModule {}

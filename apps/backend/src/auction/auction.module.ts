import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Auction, AuctionSchema } from './schema/auction.schema';
import { AuctionBid, AuctionBidSchema } from './schema/auction-bid.schema';
import { AuctionRepository } from './repository/auction.repository';
import { AuctionBidRepository } from './repository/auction-bid.repository';
import { AuctionService } from './auction.service';
import { AuctionController } from './auction.controller';
import { FinanceModule } from '../finance/finance.module';
import { AuctionScheduler } from './auction.scheduler';
import { AuctionProcessor } from './auction.processor';
import { AuctionRound, AuctionRoundSchema } from './schema/auction-round.schema';
import { AuctionRoundRepository } from './repository/auction-round.repository';
import { AuctionRoundResult, AuctionRoundResultSchema } from './schema/auction-round-result.schema';
import { AuctionRoundResultRepository } from './repository/auction-round-result.repository';
import { UserAuctionParticipation, UserAuctionParticipationSchema } from './schema/user-participation.schema';
import { UserParticipationRepository } from './repository/user-participation.repository';
import { UsersModule } from '../users/users.module';
import { TelegramModule } from '../telegram/telegram.module';
import { forwardRef } from '@nestjs/common';
import { AUCTION_QUEUE } from './constants';
import { MetricsService } from '../metrics/metrics.service';

@Module({
  imports: [
    BullModule.registerQueueAsync({
      name: AUCTION_QUEUE,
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
    MongooseModule.forFeature([
      { name: Auction.name, schema: AuctionSchema },
      { name: AuctionBid.name, schema: AuctionBidSchema },
      { name: AuctionRound.name, schema: AuctionRoundSchema },
      { name: AuctionRoundResult.name, schema: AuctionRoundResultSchema },
      { name: UserAuctionParticipation.name, schema: UserAuctionParticipationSchema },
    ]),
    FinanceModule,
    forwardRef(() => UsersModule),
    forwardRef(() => TelegramModule),
  ],
  controllers: [AuctionController],
  providers: [
    AuctionRepository,
    AuctionBidRepository,
    AuctionRoundRepository,
    AuctionRoundResultRepository,
    UserParticipationRepository,
    AuctionService,
    AuctionScheduler,
    AuctionProcessor,
    MetricsService,
  ],
  exports: [AuctionService, AuctionRepository, AuctionRoundResultRepository, UserParticipationRepository],
})
export class AuctionModule {}

import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { User, UserSchema } from './user.schema';
import { UsersService } from './users.service';
import { UserRepository } from './user.repository';
import { UsersController } from './users.controller';
import { FinanceModule } from '../finance/finance.module';
import { AuctionModule } from '../auction/auction.module';
import { UserAuctionParticipation, UserAuctionParticipationSchema } from '../auction/schema/user-participation.schema';
import { AuctionRoundResult, AuctionRoundResultSchema } from '../auction/schema/auction-round-result.schema';
import { UserParticipationRepository } from '../auction/repository/user-participation.repository';
import { AuctionRoundResultRepository } from '../auction/repository/auction-round-result.repository';
import { AuctionBid, AuctionBidSchema } from '../auction/schema/auction-bid.schema';
import { AuctionBidRepository } from '../auction/repository/auction-bid.repository';
import { UserInventory, UserInventorySchema } from './user-inventory.schema';
import { UserInventoryRepository } from './user-inventory.repository';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
    MongooseModule.forFeature([
      { name: UserAuctionParticipation.name, schema: UserAuctionParticipationSchema },
      { name: AuctionRoundResult.name, schema: AuctionRoundResultSchema },
      { name: AuctionBid.name, schema: AuctionBidSchema },
      { name: UserInventory.name, schema: UserInventorySchema },
    ]),
    FinanceModule,
    forwardRef(() => AuctionModule),
  ],
  providers: [
    UsersService,
    UserRepository,
    UserParticipationRepository,
    AuctionRoundResultRepository,
    AuctionBidRepository,
    UserInventoryRepository,
  ],
  controllers: [UsersController],
  exports: [UsersService, UserInventoryRepository],
})
export class UsersModule {}

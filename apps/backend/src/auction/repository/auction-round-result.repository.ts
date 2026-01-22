import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  AuctionRoundResult,
  AuctionRoundResultDocument,
} from '../schema/auction-round-result.schema';

@Injectable()
export class AuctionRoundResultRepository {
  constructor(
    @InjectModel(AuctionRoundResult.name)
    private readonly model: Model<AuctionRoundResultDocument>,
  ) {}

  upsertResult(data: {
    auctionId: Types.ObjectId;
    roundIndex: number;
    endsAt: Date;
    winners: AuctionRoundResult['winners'];
    participantsCount: number;
    totalBids: number;
    session?: any;
  }) {
    return this.model
      .updateOne(
        { auctionId: data.auctionId, roundIndex: data.roundIndex },
        {
          $set: {
            endsAt: data.endsAt,
            winners: data.winners,
            participantsCount: data.participantsCount,
            totalBids: data.totalBids,
          },
        },
        { upsert: true, session: data.session },
      )
      .exec();
  }

  findByAuction(auctionId: Types.ObjectId) {
    return this.model.find({ auctionId }).sort({ roundIndex: 1 }).lean().exec();
  }
}

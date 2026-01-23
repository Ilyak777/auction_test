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

  async countWinners(auctionId: Types.ObjectId, session?: any) {
    const res = await this.model
      .aggregate([
        { $match: { auctionId } },
        { $project: { winnersCount: { $size: { $ifNull: ['$winners', []] } } } },
        { $group: { _id: null, total: { $sum: '$winnersCount' } } },
      ])
      .option({ session })
      .exec();
    return res?.[0]?.total ?? 0;
  }

  async countWinnersMap(auctionIds: Types.ObjectId[]) {
    if (!auctionIds.length) return new Map<string, number>();
    const res = await this.model
      .aggregate([
        { $match: { auctionId: { $in: auctionIds } } },
        { $project: { auctionId: 1, winnersCount: { $size: { $ifNull: ['$winners', []] } } } },
        { $group: { _id: '$auctionId', total: { $sum: '$winnersCount' } } },
      ])
      .exec();
    const map = new Map<string, number>();
    res.forEach((row: any) => {
      map.set(row._id.toString(), row.total ?? 0);
    });
    return map;
  }

  async ensurePlaceholder(data: {
    auctionId: Types.ObjectId;
    roundIndex: number;
    endsAt: Date;
  }) {
    await this.model.updateOne(
      { auctionId: data.auctionId, roundIndex: data.roundIndex },
      {
        $setOnInsert: {
          winners: [],
          participantsCount: 0,
          totalBids: 0,
          endsAt: data.endsAt,
        },
      },
      { upsert: true },
    );
  }
}

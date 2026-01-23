import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, Types } from 'mongoose';
import { AuctionBid, AuctionBidDocument } from '../schema/auction-bid.schema';

@Injectable()
export class AuctionBidRepository {
  constructor(@InjectModel(AuctionBid.name) private readonly model: Model<AuctionBidDocument>) {}

  createBid(
    auctionId: Types.ObjectId,
    roundIndex: number,
    userId: Types.ObjectId,
    amount: number,
    session?: ClientSession,
  ) {
    return this.model.create([{ auctionId, roundIndex, userId, amount }], { session });
  }

  async latestBid(auctionId: Types.ObjectId) {
    return this.model.findOne({ auctionId }).sort({ createdAt: -1 }).lean().exec();
  }

  async roundWinner(auctionId: Types.ObjectId, roundIndex: number) {
    return this.model
      .findOne({ auctionId, roundIndex })
      .sort({ amount: -1, createdAt: -1 })
      .lean()
      .exec();
  }

  async roundBids(auctionId: Types.ObjectId, roundIndex: number) {
    return this.model.find({ auctionId, roundIndex }).lean().exec();
  }

  async lastBid(auctionId: Types.ObjectId) {
    return this.model.findOne({ auctionId }).sort({ createdAt: -1 }).lean().exec();
  }

  async lastBidsForAuctions(auctionIds: Types.ObjectId[]) {
    if (!auctionIds.length) return new Map<string, { userId: string; amount: number }>();
    const res = await this.model
      .aggregate([
        { $match: { auctionId: { $in: auctionIds } } },
        { $sort: { createdAt: -1 } },
        {
          $group: {
            _id: '$auctionId',
            userId: { $first: '$userId' },
            amount: { $first: '$amount' },
          },
        },
      ])
      .exec();
    const map = new Map<string, { userId: string; amount: number }>();
    res.forEach((row: any) => {
      map.set(row._id.toString(), {
        userId: row.userId.toString(),
        amount: row.amount,
      });
    });
    return map;
  }

  async lastBidsByAuction(auctionId: Types.ObjectId, limit = 10) {
    return this.model
      .find({ auctionId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
      .exec();
  }

  async topTotalsByRound(auctionId: Types.ObjectId, roundIndex: number, limit = 10) {
    return this.model
      .aggregate([
        { $match: { auctionId, roundIndex } },
        {
          $group: {
            _id: '$userId',
            total: { $sum: '$amount' },
            lastBidAt: { $max: '$createdAt' },
          },
        },
        { $sort: { total: -1, lastBidAt: 1, _id: 1 } },
        { $limit: limit },
      ])
      .exec();
  }

  async totalsByRound(
    auctionId: Types.ObjectId,
    roundIndex: number,
    limit?: number,
    session?: any,
  ) {
    const pipeline: any[] = [
      { $match: { auctionId, roundIndex } },
      {
        $group: {
          _id: '$userId',
          total: { $sum: '$amount' },
          lastBidAt: { $max: '$createdAt' },
        },
      },
      { $sort: { total: -1, lastBidAt: 1, _id: 1 } },
    ];
    if (limit) {
      pipeline.push({ $limit: limit });
    }
    return this.model.aggregate(pipeline).session(session).exec();
  }

  async distinctParticipants(auctionId: Types.ObjectId) {
    return this.model.distinct('userId', { auctionId }).exec();
  }

  async totalsByAuction(auctionId: Types.ObjectId) {
    return this.model
      .aggregate([
        { $match: { auctionId } },
        { $group: { _id: '$userId', total: { $sum: '$amount' } } },
      ])
      .exec();
  }
}

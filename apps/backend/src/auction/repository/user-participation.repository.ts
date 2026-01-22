import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  UserAuctionParticipation,
  UserAuctionParticipationDocument,
} from '../schema/user-participation.schema';

@Injectable()
export class UserParticipationRepository {
  constructor(
    @InjectModel(UserAuctionParticipation.name)
    private readonly model: Model<UserAuctionParticipationDocument>,
  ) {}

  async touchOnBid(userId: Types.ObjectId, auctionId: Types.ObjectId, roundIndex: number, amount: number, now: Date) {
    await this.model
      .updateOne(
        { userId, auctionId },
        {
          $setOnInsert: { firstBidAt: now },
          $set: { lastBidAt: now },
          $inc: { totalBid: amount },
          $addToSet: { roundsParticipated: roundIndex },
        },
        { upsert: true },
      )
      .exec();
  }

  async addWin(userId: Types.ObjectId, auctionId: Types.ObjectId, roundIndex: number) {
    await this.model
      .updateOne(
        { userId, auctionId },
        { $addToSet: { wonRounds: roundIndex }, $inc: { wonCount: 1 } },
        { upsert: true },
      )
      .exec();
  }

  async findRecentByUser(userId: Types.ObjectId, limit = 20) {
    return this.model
      .find({ userId })
      .sort({ lastBidAt: -1 })
      .limit(limit)
      .lean()
      .exec();
  }

  async findWinsByUser(userId: Types.ObjectId, limit = 20) {
    return this.model
      .find({ userId, wonCount: { $gt: 0 } })
      .sort({ updatedAt: -1 })
      .limit(limit)
      .lean()
      .exec();
  }

  async paginateParticipation(userId: Types.ObjectId, skip = 0, limit = 20) {
    return this.model
      .find({ userId })
      .sort({ lastBidAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
      .exec();
  }

  async paginateWins(userId: Types.ObjectId, skip = 0, limit = 20) {
    return this.model
      .find({ userId, wonCount: { $gt: 0 } })
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
      .exec();
  }

  async countParticipants(auctionId: Types.ObjectId) {
    return this.model.countDocuments({ auctionId }).exec();
  }

  async countWinners(auctionId: Types.ObjectId) {
    return this.model.countDocuments({ auctionId, wonCount: { $gt: 0 } }).exec();
  }

  async findByAuction(auctionId: Types.ObjectId) {
    return this.model.find({ auctionId }).lean().exec();
  }
}

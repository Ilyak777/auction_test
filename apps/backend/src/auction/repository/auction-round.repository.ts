import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuctionRound, AuctionRoundDocument } from '../schema/auction-round.schema';

@Injectable()
export class AuctionRoundRepository {
  constructor(@InjectModel(AuctionRound.name) private readonly model: Model<AuctionRoundDocument>) {}

  getRound(auctionId: Types.ObjectId, roundIndex: number) {
    return this.model.findOne({ auctionId, roundIndex }).lean().exec();
  }

  async createRound(payload: {
    auctionId: Types.ObjectId;
    roundIndex: number;
    participants: Types.ObjectId[];
    dynamicMinBid: number;
    endsAt: Date;
  }) {
    const doc = await this.model.create({
      auctionId: payload.auctionId,
      roundIndex: payload.roundIndex,
      participants: payload.participants,
      winners: [],
      dynamicMinBid: payload.dynamicMinBid,
      endsAt: payload.endsAt,
    });
    return doc.toObject();
  }

  async addParticipant(auctionId: Types.ObjectId, roundIndex: number, userId: Types.ObjectId) {
    await this.model
      .updateOne({ auctionId, roundIndex }, { $addToSet: { participants: userId } })
      .exec();
  }

  async setWinners(
    auctionId: Types.ObjectId,
    roundIndex: number,
    winners: Types.ObjectId[],
    endsAt?: Date,
    dynamicMinBid?: number,
  ) {
    await this.model
      .updateOne(
        { auctionId, roundIndex },
        { $set: { winners, ...(endsAt ? { endsAt } : {}), ...(dynamicMinBid ? { dynamicMinBid } : {}) } },
      )
      .exec();
  }

  async winnersBefore(auctionId: Types.ObjectId, userId: Types.ObjectId) {
    const res = await this.model
      .findOne({ auctionId, winners: userId }, { _id: 1 })
      .lean()
      .exec();
    return !!res;
  }

  async upsertRound(payload: {
    auctionId: Types.ObjectId;
    roundIndex: number;
    participants: Types.ObjectId[];
    winners: Types.ObjectId[];
    dynamicMinBid: number;
    endsAt: Date;
  }) {
    await this.model
      .updateOne(
        { auctionId: payload.auctionId, roundIndex: payload.roundIndex },
        {
          $set: {
            participants: payload.participants,
            winners: payload.winners,
            dynamicMinBid: payload.dynamicMinBid,
            endsAt: payload.endsAt,
          },
        },
        { upsert: true },
      )
      .exec();
  }

  async allWinners(auctionId: Types.ObjectId): Promise<Types.ObjectId[]> {
    const rows = await this.model.aggregate([
      { $match: { auctionId } },
      { $unwind: '$winners' },
      { $group: { _id: '$winners' } },
    ]);
    return rows.map((r: any) => r._id as Types.ObjectId);
  }
}

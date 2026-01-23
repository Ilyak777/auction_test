import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types, ClientSession } from 'mongoose';
import { Auction, AuctionDocument, AuctionStatus } from '../schema/auction.schema';

@Injectable()
export class AuctionRepository {
  constructor(@InjectModel(Auction.name) private readonly model: Model<AuctionDocument>) {}

  findById(id: string | Types.ObjectId) {
    return this.model.findById(id).exec();
  }

  findByIdLean(id: string | Types.ObjectId) {
    return this.model.findById(id).lean().exec();
  }

  listAll() {
    return this.model.find().lean().exec();
  }

  listByStatus(status?: string) {
    const query: any = {};
    if (status && status !== 'ALL') {
      query.status = status;
    }
    const sort: any =
      status === 'FINISHED'
        ? { finishedAt: -1, createdAt: -1 }
        : { roundEndsAt: 1, createdAt: -1 };
    return this.model.find(query).sort(sort as any).lean().exec();
  }

  async createAuction(payload: {
    title: string;
    totalPrizes: number;
    winnersPerRound: number;
    rounds: number;
    currentRound: number;
    status: string;
    minBid: number;
    roundDurationMs: number;
    totalDurationMs: number;
    antiSnipingSeconds?: number;
    roundEndsAt: Date;
    finishedAt?: Date;
  }) {
    const doc = await this.model.create(payload);
    return doc.toObject();
  }

  async findForSnapshot() {
    return this.model
      .find(
        {
          status: { $in: [AuctionStatus.ACTIVE, AuctionStatus.DRAFT] },
        },
        {
          title: 1,
          rounds: 1,
          currentRound: 1,
          status: 1,
          roundEndsAt: 1,
          antiSnipingSeconds: 1,
          totalPrizes: 1,
          winnersPerRound: 1,
          roundDurationMs: 1,
          totalDurationMs: 1,
          minBid: 1,
          roundStartedAt: 1,
          prizeName: 1,
          createdAt: 1,
        },
      )
      .sort({ roundEndsAt: 1, createdAt: -1 })
      .lean()
      .exec();
  }

  async advanceRound(
    id: Types.ObjectId,
    expectedRound: number,
    update: Partial<Auction>,
  ): Promise<number> {
    const res = await this.model
      .updateOne({ _id: id, currentRound: expectedRound }, { $set: update })
      .exec();
    return res.matchedCount ?? 0;
  }

  async setRoundEndsAt(
    id: Types.ObjectId,
    roundEndsAt: Date,
    session?: ClientSession,
  ): Promise<void> {
    await this.model.updateOne({ _id: id }, { $set: { roundEndsAt } }, { session }).exec();
  }

  findManyByIds(ids: string[]) {
    const objectIds = ids.filter(Boolean).map((id) => new Types.ObjectId(id));
    if (!objectIds.length) return Promise.resolve([]);
    return this.model.find({ _id: { $in: objectIds } }).lean().exec();
  }

  async setStatus(id: Types.ObjectId, status: AuctionStatus, session?: ClientSession) {
    await this.model.updateOne({ _id: id }, { $set: { status } }, { session }).exec();
  }

  async advanceToRound(
    id: Types.ObjectId,
    expectedRound: number,
    update: Partial<Auction>,
  ): Promise<boolean> {
    const res = await this.model
      .updateOne(
        { _id: id, currentRound: expectedRound - 1 },
        { $set: { ...update, currentRound: expectedRound } },
      )
      .exec();
    return (res.matchedCount ?? 0) > 0;
  }

  async transitionStatus(
    id: Types.ObjectId,
    expectedRound: number,
    from: AuctionStatus,
    to: AuctionStatus,
  ) {
    const res = await this.model
      .updateOne({ _id: id, currentRound: expectedRound, status: from }, { $set: { status: to } })
      .exec();
    return (res.matchedCount ?? 0) > 0;
  }

  async casStatus(
    id: Types.ObjectId,
    expectedRound: number,
    from: AuctionStatus,
    to: AuctionStatus,
  ) {
    const res = await this.model
      .updateOne(
        { _id: id, currentRound: expectedRound, status: from },
        { $set: { status: to } },
      )
      .exec();
    return (res.modifiedCount ?? 0) > 0;
  }

  async updateAfterFinalize(
    id: Types.ObjectId,
    roundIndex: number,
    payload: Partial<Auction>,
    expectedStatus: AuctionStatus | null = AuctionStatus.FINALIZING,
  ) {
    const filter: any = { _id: id, currentRound: roundIndex };
    if (expectedStatus) filter.status = expectedStatus;
    let res = await this.model.updateOne(filter, { $set: payload }).exec();
    if ((res.modifiedCount ?? 0) === 0 && expectedStatus) {
      res = await this.model.updateOne({ _id: id, currentRound: roundIndex }, { $set: payload }).exec();
    }
    return res.modifiedCount ?? 0;
  }

  async forceFinish(id: Types.ObjectId) {
    return this.model
      .updateOne(
        { _id: id },
        { $set: { status: AuctionStatus.FINISHED, finishedAt: new Date() } },
      )
      .exec();
  }
}

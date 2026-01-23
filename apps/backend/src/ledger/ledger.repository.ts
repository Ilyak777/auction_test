import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, Types } from 'mongoose';
import { Ledger, LedgerDocument, LedgerType } from './ledger.schema';

@Injectable()
export class LedgerRepository {
  constructor(@InjectModel(Ledger.name) private readonly ledgerModel: Model<LedgerDocument>) {}

  async append(
    userId: Types.ObjectId,
    type: LedgerType,
    amount: number,
    idempotencyKey: string,
    refId: string | undefined,
    session?: ClientSession | null,
  ) {
    try {
      await this.ledgerModel.create(
        [
          {
            userId,
            type,
            amount,
            idempotencyKey,
            refId,
          },
        ],
        session ? { session } : {},
      );
      return true;
    } catch (err: any) {
      if (err?.code === 11000) {
        return false;
      }
      throw err;
    }
  }

  async aggregateReserveByAuction(auctionId: string) {
    const rows = await this.ledgerModel.aggregate([
      { $match: { refId: auctionId } },
      {
        $group: {
          _id: '$userId',
          balance: {
            $sum: {
              $switch: {
                branches: [
                  { case: { $eq: ['$type', 'RESERVE'] }, then: '$amount' },
                  { case: { $eq: ['$type', 'UNRESERVE'] }, then: { $multiply: ['$amount', -1] } },
                  { case: { $eq: ['$type', 'DEBIT_RESERVED'] }, then: { $multiply: ['$amount', -1] } },
                ],
                default: 0,
              },
            },
          },
        },
      },
      { $match: { balance: { $gt: 0 } } },
    ]);
    return rows.map((r) => ({ userId: r._id as Types.ObjectId, amount: r.balance as number }));
  }
}

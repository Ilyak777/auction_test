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
    session: ClientSession,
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
        { session },
      );
      return true;
    } catch (err: any) {
      if (err?.code === 11000) {
        return false;
      }
      throw err;
    }
  }
}

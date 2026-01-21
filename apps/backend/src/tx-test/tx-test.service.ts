import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';
import { TxTest, TxTestDocument } from './tx-test.schema';

@Injectable()
export class TxTestService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(TxTest.name) private readonly txModel: Model<TxTestDocument>,
  ) {}

  async successTx() {
    const session = await this.connection.startSession();
    try {
      const result = await session.withTransaction(async () => {
        const docs = await this.txModel.create(
          [{ value: 1 }, { value: 2 }],
          { session },
        );
        return docs;
      }, { writeConcern: { w: 'majority' } });

      return result;
    } finally {
      await session.endSession();
    }
  }

  async failTx() {
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.txModel.create([{ value: 999 }], { session });
        throw new Error('Forced failure to test rollback');
      }, { writeConcern: { w: 'majority' } });
    } finally {
      await session.endSession();
    }
  }
}

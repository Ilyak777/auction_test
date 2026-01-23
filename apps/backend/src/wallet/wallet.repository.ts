import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, Types } from 'mongoose';
import { Wallet, WalletDocument } from './wallet.schema';

@Injectable()
export class WalletRepository {
  constructor(@InjectModel(Wallet.name) private readonly walletModel: Model<WalletDocument>) {}

  createInitial(userId: Types.ObjectId, initialBalance: number, session: ClientSession) {
    return this.walletModel.create([{ userId, balance: initialBalance, reserved: 0 }], { session });
  }

  findByUserId(userId: Types.ObjectId) {
    return this.walletModel.findOne({ userId }).lean().exec();
  }

  incBalanceAndReserve(
    userId: Types.ObjectId,
    deltaBalance: number,
    deltaReserved: number,
    session: ClientSession,
  ) {
    return this.walletModel
      .updateOne(
        { userId, balance: { $gte: -deltaBalance }, reserved: { $gte: -deltaReserved } },
        { $inc: { balance: deltaBalance, reserved: deltaReserved } },
        { session },
      )
      .exec();
  }

  setBalance(userId: Types.ObjectId, balance: number, session?: ClientSession | null) {
    return this.walletModel
      .updateOne({ userId }, { $set: { balance, reserved: 0 } }, session ? { session } : {})
      .exec();
  }
}

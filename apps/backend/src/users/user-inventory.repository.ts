import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { UserInventory, UserInventoryDocument } from './user-inventory.schema';

@Injectable()
export class UserInventoryRepository {
  constructor(
    @InjectModel(UserInventory.name)
    private readonly model: Model<UserInventoryDocument>,
  ) {}

  addItem(params: {
    userId: Types.ObjectId;
    auctionId: Types.ObjectId;
    roundIndex: number;
    giftName: string;
    rank: number;
  }) {
    return this.model.create(params);
  }

  findByUser(userId: Types.ObjectId, limit = 50) {
    return this.model.find({ userId }).sort({ createdAt: -1 }).limit(limit).lean().exec();
  }
}

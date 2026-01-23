import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument, UserRole, UserStatus, TelegramStatus } from './user.schema';

@Injectable()
export class UserRepository {
  constructor(@InjectModel(User.name) private readonly userModel: Model<UserDocument>) {}

  upsertByTelegram(data: {
    tgId: string;
    username?: string;
    firstName?: string;
    lastName?: string;
    photoUrl?: string;
  }): Promise<UserDocument> {
    const update = {
      username: data.username,
      firstName: data.firstName,
      lastName: data.lastName,
      photoUrl: data.photoUrl,
    };

    return this.userModel
      .findOneAndUpdate(
        { tgId: data.tgId },
        {
          $set: update,
          $setOnInsert: {
            tgId: data.tgId,
            role: UserRole.SUPERADMIN,
            status: UserStatus.ACTIVE,
          },
        },
        { new: true, upsert: true },
      )
      .exec();
  }

  findById(id: string): Promise<UserDocument | null> {
    return this.userModel.findById(id).exec();
  }

  findByTelegramId(tgId: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ tgId }).exec();
  }

  async markTelegramBlocked(tgId: string) {
    await this.userModel
      .updateOne({ tgId }, { $set: { tgStatus: TelegramStatus.BLOCKED } })
      .exec();
  }

  async fetchTelegramChunk(afterId?: string, limit = 1000) {
    const query: any = { status: UserStatus.ACTIVE, tgStatus: { $ne: TelegramStatus.BLOCKED } };
    if (afterId) {
      query._id = { $gt: afterId };
    }
    const rows = await this.userModel
      .find(query, { tgId: 1 })
      .sort({ _id: 1 })
      .limit(limit)
      .lean()
      .exec();
    return rows;
  }

  findManyByIds(ids: string[], fields: Record<string, 1 | true> = {}) {
    if (!ids.length) return [];
    return this.userModel
      .find(
        { _id: { $in: ids } },
        { tgId: 1, username: 1, firstName: 1, lastName: 1, role: 1, status: 1, ...fields },
      )
      .lean()
      .exec();
  }
}

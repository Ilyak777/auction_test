import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument, UserRole, UserStatus } from './user.schema';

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
        { $set: update, $setOnInsert: { tgId: data.tgId } },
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
}

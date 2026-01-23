import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { User } from './user.schema';
import { Auction } from '../auction/schema/auction.schema';

@Schema({ timestamps: true })
export class UserInventory {
  _id: any;

  @Prop({ type: Types.ObjectId, ref: User.name, required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: Auction.name, required: true, index: true })
  auctionId!: Types.ObjectId;

  @Prop({ required: true })
  roundIndex!: number;

  @Prop({ required: true })
  giftName!: string;

  @Prop({ required: true })
  rank!: number;
}

export type UserInventoryDocument = UserInventory & Document;
export const UserInventorySchema = SchemaFactory.createForClass(UserInventory);
UserInventorySchema.index({ userId: 1, auctionId: 1 });

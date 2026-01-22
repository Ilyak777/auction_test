import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { User } from '../../users/user.schema';
import { Auction } from './auction.schema';

@Schema({ timestamps: true })
export class UserAuctionParticipation {
  _id: any;

  @Prop({ type: Types.ObjectId, ref: User.name, required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: Auction.name, required: true, index: true })
  auctionId!: Types.ObjectId;

  @Prop({ required: true })
  firstBidAt!: Date;

  @Prop({ required: true })
  lastBidAt!: Date;

  @Prop({ required: true, default: 0 })
  totalBid!: number;

  @Prop({ type: [Number], default: [] })
  roundsParticipated!: number[];

  @Prop({ type: [Number], default: [] })
  wonRounds!: number[];

  @Prop({ required: true, default: 0 })
  wonCount!: number;
}

export type UserAuctionParticipationDocument = UserAuctionParticipation & Document;

export const UserAuctionParticipationSchema =
  SchemaFactory.createForClass(UserAuctionParticipation);

UserAuctionParticipationSchema.index({ userId: 1, auctionId: 1 }, { unique: true });
UserAuctionParticipationSchema.index({ userId: 1, lastBidAt: -1 });
UserAuctionParticipationSchema.index({ auctionId: 1 });

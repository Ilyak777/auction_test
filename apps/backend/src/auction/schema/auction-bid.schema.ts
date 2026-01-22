import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { Auction } from './auction.schema';
import { User } from '../../users/user.schema';

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class AuctionBid {
  _id: any;

  @Prop({ type: Types.ObjectId, ref: Auction.name, index: true, required: true })
  auctionId!: Types.ObjectId;

  @Prop({ required: true })
  roundIndex!: number;

  @Prop({ type: Types.ObjectId, ref: User.name, index: true, required: true })
  userId!: Types.ObjectId;

  @Prop({ required: true })
  amount!: number;
}

export type AuctionBidDocument = AuctionBid & Document;

export const AuctionBidSchema = SchemaFactory.createForClass(AuctionBid);

AuctionBidSchema.index({ auctionId: 1, round: 1, createdAt: -1 });

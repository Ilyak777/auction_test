import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { Auction } from './auction.schema';
import { User } from '../../users/user.schema';

@Schema({ timestamps: true })
export class AuctionRound {
  _id: any;

  @Prop({ type: Types.ObjectId, ref: Auction.name, index: true, required: true })
  auctionId!: Types.ObjectId;

  @Prop({ required: true })
  roundIndex!: number;

  @Prop({ type: [Types.ObjectId], ref: User.name, default: [] })
  participants!: Types.ObjectId[];

  @Prop({ type: [Types.ObjectId], ref: User.name, default: [] })
  winners!: Types.ObjectId[];

  @Prop({ required: true })
  dynamicMinBid!: number;

  @Prop({ required: true })
  endsAt!: Date;
}

export type AuctionRoundDocument = AuctionRound & Document;

export const AuctionRoundSchema = SchemaFactory.createForClass(AuctionRound);
AuctionRoundSchema.index({ auctionId: 1, roundIndex: 1 }, { unique: true });

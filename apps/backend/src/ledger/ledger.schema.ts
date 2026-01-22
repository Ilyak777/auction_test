import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type LedgerDocument = Ledger & Document;

export type LedgerType = 'INIT' | 'DEPOSIT' | 'RESERVE' | 'UNRESERVE' | 'DEBIT_RESERVED';

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class Ledger {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ type: String, required: true, enum: ['INIT', 'DEPOSIT', 'RESERVE', 'UNRESERVE', 'DEBIT_RESERVED'] })
  type!: LedgerType;

  @Prop({ type: Number, required: true })
  amount!: number;

  @Prop({ type: String })
  refId?: string;

  @Prop({ type: String, required: true, unique: true })
  idempotencyKey!: string;
}

export const LedgerSchema = SchemaFactory.createForClass(Ledger);
LedgerSchema.index({ userId: 1, createdAt: -1 });
LedgerSchema.index({ idempotencyKey: 1 }, { unique: true });

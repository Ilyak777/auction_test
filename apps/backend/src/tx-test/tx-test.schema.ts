import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ collection: 'tx_tests', timestamps: true })
export class TxTest {
  @Prop({ type: Number, required: true })
  value!: number;
}

export type TxTestDocument = HydratedDocument<TxTest>;
export const TxTestSchema = SchemaFactory.createForClass(TxTest);

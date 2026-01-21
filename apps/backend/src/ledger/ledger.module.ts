import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Ledger, LedgerSchema } from './ledger.schema';
import { LedgerRepository } from './ledger.repository';

@Module({
  imports: [MongooseModule.forFeature([{ name: Ledger.name, schema: LedgerSchema }])],
  providers: [LedgerRepository],
  exports: [LedgerRepository],
})
export class LedgerModule {}

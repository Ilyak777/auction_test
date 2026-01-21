import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TxTestController } from './tx-test.controller';
import { TxTest, TxTestSchema } from './tx-test.schema';
import { TxTestService } from './tx-test.service';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: TxTest.name, schema: TxTestSchema }]),
  ],
  controllers: [TxTestController],
  providers: [TxTestService],
})
export class TxTestModule {}

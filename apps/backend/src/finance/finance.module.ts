import { Module } from '@nestjs/common';
import { WalletModule } from '../wallet/wallet.module';
import { LedgerModule } from '../ledger/ledger.module';
import { FinanceService } from './finance.service';
import { RedisPubSubModule } from '../redis/redis-pubsub.module';
import { FinanceController } from './finance.controller';

@Module({
  imports: [WalletModule, LedgerModule, RedisPubSubModule],
  controllers: [FinanceController],
  providers: [FinanceService],
  exports: [FinanceService],
})
export class FinanceModule {}

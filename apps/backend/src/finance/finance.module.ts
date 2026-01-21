import { Module } from '@nestjs/common';
import { WalletModule } from '../wallet/wallet.module';
import { LedgerModule } from '../ledger/ledger.module';
import { FinanceService } from './finance.service';

@Module({
  imports: [WalletModule, LedgerModule],
  providers: [FinanceService],
  exports: [FinanceService],
})
export class FinanceModule {}

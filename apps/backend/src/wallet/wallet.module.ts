import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Wallet, WalletSchema } from './wallet.schema';
import { WalletRepository } from './wallet.repository';
import { WalletController } from './wallet.controller';
import { FinanceModule } from '../finance/finance.module';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Wallet.name, schema: WalletSchema }]),
    forwardRef(() => FinanceModule),
  ],
  providers: [WalletRepository],
  controllers: [WalletController],
  exports: [WalletRepository],
})
export class WalletModule {}

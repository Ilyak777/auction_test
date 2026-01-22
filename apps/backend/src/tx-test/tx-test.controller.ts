import { Controller, HttpCode, Post } from '@nestjs/common';
import { TxTestService } from './tx-test.service';

@Controller('tx')
export class TxTestController {
  constructor(private readonly service: TxTestService) {}

  @Post('success')
  async success() {
    const docs = await this.service.successTx();
    return { inserted: docs?.length ?? 0 };
  }

  @Post('fail')
  @HttpCode(500)
  async fail() {
    await this.service.failTx();
    return { rolledBack: true };
  }
}

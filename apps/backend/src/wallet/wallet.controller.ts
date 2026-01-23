import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BannedGuard } from '../auth/guards/banned.guard';
import { FinanceService } from '../finance/finance.service';
import { Types } from 'mongoose';
import { IsNumber } from 'class-validator';
import { Req } from '@nestjs/common';
import { Request } from 'express';

class SetBalanceDto {
  @IsNumber()
  amount!: number;
}

@Controller('wallet')
@UseGuards(JwtAuthGuard, BannedGuard)
@ApiTags('wallet')
@ApiBearerAuth()
export class WalletController {
  constructor(private readonly finance: FinanceService) {}

  @Post('set')
  @ApiBody({ type: SetBalanceDto })
  @ApiResponse({ status: 200 })
  async setBalance(@Body() body: SetBalanceDto, @Req() req: Request) {
    const user = req.user as any;
    const userId = new Types.ObjectId(user.sub || user.id);
    const updated = await this.finance.setBalance(userId, Number(body.amount));
    return { balance: updated?.balance, reserved: updated?.reserved };
  }
}

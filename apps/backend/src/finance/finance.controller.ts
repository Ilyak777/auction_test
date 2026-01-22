import { Body, Controller, Post, Req, UseGuards, BadRequestException } from '@nestjs/common';
import { Request } from 'express';
import { randomUUID } from 'crypto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BannedGuard } from '../auth/guards/banned.guard';
import { FinanceService } from './finance.service';
import { UserDocument } from '../users/user.schema';

class AmountDto {
  amount!: number;
  idempotencyKey?: string;
  auctionId?: string;
}

@Controller('wallet')
@UseGuards(JwtAuthGuard, BannedGuard)
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @Post('init')
  async init(@Req() req: Request, @Body() body: AmountDto) {
    const user = req.user as UserDocument;
    const key = body.idempotencyKey || randomUUID();
    const wallet = await this.financeService.initWalletIfNeeded(user, key);
    return wallet;
  }

  @Post('deposit')
  async deposit(@Req() req: Request, @Body() body: AmountDto) {
    const user = req.user as UserDocument;
    const amount = this.parseAmount(body.amount);
    const key = body.idempotencyKey || randomUUID();
    return this.financeService.deposit(user._id, amount, key);
  }

  @Post('reserve')
  async reserve(@Req() req: Request, @Body() body: AmountDto) {
    const user = req.user as UserDocument;
    const amount = this.parseAmount(body.amount);
    if (!body.auctionId) throw new BadRequestException('auctionId required');
    const key = body.idempotencyKey || randomUUID();
    return this.financeService.reserve(user._id, amount, body.auctionId, key);
  }

  @Post('unreserve')
  async unreserve(@Req() req: Request, @Body() body: AmountDto) {
    const user = req.user as UserDocument;
    const amount = this.parseAmount(body.amount);
    if (!body.auctionId) throw new BadRequestException('auctionId required');
    const key = body.idempotencyKey || randomUUID();
    return this.financeService.unreserve(user._id, amount, body.auctionId, key);
  }

  @Post('debit')
  async debit(@Req() req: Request, @Body() body: AmountDto) {
    const user = req.user as UserDocument;
    const amount = this.parseAmount(body.amount);
    if (!body.auctionId) throw new BadRequestException('auctionId required');
    const key = body.idempotencyKey || randomUUID();
    return this.financeService.debitReserved(user._id, amount, body.auctionId, key);
  }

  private parseAmount(value: any): number {
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new BadRequestException('amount must be > 0');
    }
    return amount;
  }
}

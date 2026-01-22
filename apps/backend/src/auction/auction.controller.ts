import { Body, Controller, Param, Post, Req, UseGuards, Get, Query } from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BannedGuard } from '../auth/guards/banned.guard';
import { AuctionService } from './auction.service';
import { UserDocument } from '../users/user.schema';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/guards/roles.decorator';
import { UserRole } from '../users/user.schema';
import { CreateAuctionDto } from './dto/auction.dto';
import { IsNumber, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { StatusQueryDto } from './dto/status-query.dto';
import { AuctionStatus } from './schema/auction.schema';
import { ApiBearerAuth, ApiBody, ApiProperty, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';

class BidDto {
  @ApiProperty({ type: Number, example: 100 })
  @Type(() => Number)
  @IsNumber()
  amount!: number;
  @ApiProperty({ type: String, required: false, example: 'bid-uuid-1' })
  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}

@ApiTags('auction')
@ApiBearerAuth()
@Controller('auction')
export class AuctionController {
  constructor(private readonly auctionService: AuctionService) {}

  @UseGuards(JwtAuthGuard, BannedGuard)
  @Get()
  @ApiQuery({ name: 'status', required: false, enum: AuctionStatus })
  @ApiResponse({ status: 200 })
  async list(@Query() query: StatusQueryDto) {
    const status = query.status ?? AuctionStatus.ACTIVE;
    return this.auctionService.listAuctions(status);
  }

  @UseGuards(JwtAuthGuard, BannedGuard)
  @Get(':id')
  @ApiResponse({ status: 200 })
  async get(@Param('id') id: string) {
    const item = await this.auctionService.getAuction(id);
    return item ?? {};
  }

  @UseGuards(JwtAuthGuard, BannedGuard)
  @Get(':id/results')
  @ApiResponse({ status: 200 })
  async results(@Param('id') id: string) {
    return this.auctionService.getResults(id);
  }

  @UseGuards(JwtAuthGuard, BannedGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPERADMIN)
  @Post()
  @ApiBody({ type: CreateAuctionDto })
  @ApiResponse({ status: 201 })
  async create(@Body() body: CreateAuctionDto) {
    return this.auctionService.createAuction({
      title: body.title,
      totalPrizes: Number(body.totalPrizes),
      rounds: Number(body.rounds),
      minBid: Number(body.minBid),
      timingMode: body.timingMode,
      totalDurationMs: body.totalDurationMs ? Number(body.totalDurationMs) : undefined,
      roundDurationMs: body.roundDurationMs ? Number(body.roundDurationMs) : undefined,
    });
  }

  @UseGuards(JwtAuthGuard, BannedGuard)
  @Post(':id/bid')
  @ApiBody({ type: BidDto })
  @ApiResponse({ status: 201 })
  async bid(@Param('id') id: string, @Body() body: BidDto, @Req() req: Request) {
    const user = req.user as UserDocument;
    return this.auctionService.placeBid({
      auctionId: id,
      userId: user._id.toString(),
      amount: body.amount,
      idempotencyKey: body.idempotencyKey,
    });
  }
}

import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UsersService } from '../users/users.service';
import { verifyTelegramInitData } from './util/telegram.util';
import { UserDocument, UserRole, UserStatus } from '../users/user.schema';
import { FinanceService } from '../finance/finance.service';
import { RedisPubSubService } from '../redis/redis-pubsub.service';
import { log } from 'node:console';

interface TelegramUserPayload {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly financeService: FinanceService,
    private readonly pubsub: RedisPubSubService,
  ) {}

  async loginWithTelegram(initData: string) {
    const botToken = this.configService.get<string>('TELEGRAM_BOT_TOKEN');
    if (!botToken) {
      throw new UnauthorizedException('Bot token not configured');
    }

    const parsed = verifyTelegramInitData(initData, botToken);
    const userRaw = parsed.user as string;
    if (!userRaw) {
      throw new UnauthorizedException('User payload missing');
    }

    const tgUser: TelegramUserPayload = JSON.parse(userRaw);
    if (!tgUser?.id) {
      throw new UnauthorizedException('Invalid user payload');
    }

    const user = await this.usersService.upsertByTelegram({
      tgId: String(tgUser.id),
      username: tgUser.username,
      firstName: tgUser.first_name,
      lastName: tgUser.last_name,
      photoUrl: tgUser.photo_url,
    });

    if (user.status === UserStatus.BANNED) {
      throw new ForbiddenException('User banned');
    }

    const wallet = await this.financeService.initWalletIfNeeded(user, `auth:${user._id.toString()}`);
    if (wallet) {
      await this.pubsub.publish(`wallet:update:${user._id.toString()}`, {
        balance: wallet.balance,
        reserved: wallet.reserved,
      });
    }

    const accessToken = await this.signRawToken(user);
    console.log(accessToken);
    
    return {
      accessToken,
      user: this.serializeUser(user),
    };
  }

  async signRawToken(user: UserDocument) {
    const payload = {
      sub: user._id.toString(),
      tgId: user.tgId,
      role: user.role,
    };
    return this.jwtService.signAsync(payload);
  }

  private serializeUser(user: UserDocument) {
    return {
      id: user._id.toString(),
      tgId: user.tgId,
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      status: user.status,
    };
  }
}

import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Bot, InputFile } from 'grammy';

@Injectable()
export class TelegramService implements OnModuleDestroy {
  private readonly token: string | undefined;
  private readonly enabled: boolean;
  private bot: Bot | null = null;

  constructor(private readonly config: ConfigService) {
    this.token = this.config.get<string>('TELEGRAM_BOT_TOKEN');
    this.enabled =
      (process.env.ENABLE_TELEGRAM_NOTIFICATIONS || 'true').toLowerCase() === 'true' &&
      !!this.token;
    if (this.enabled && this.token) {
      this.bot = new Bot(this.token);
    }
  }

  async sendMessage(tgId: string, text: string) {
    if (!this.enabled || !this.bot) {
      return;
    }
    if (!tgId || !text) {
      return;
    }
    await this.bot.api.sendMessage(tgId, text);
  }

  async onModuleDestroy() {
    if (this.bot) {
      await this.bot.stop();
    }
  }
}

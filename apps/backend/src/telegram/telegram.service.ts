import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class TelegramService {
  private readonly token: string | undefined;
  private readonly enabled: boolean;

  constructor(private readonly config: ConfigService) {
    this.token = this.config.get<string>('TELEGRAM_BOT_TOKEN');
    this.enabled = (process.env.ENABLE_TELEGRAM_NOTIFICATIONS || 'false') === 'true';
  }

  async sendMessage(tgId: string, text: string) {
    if (!this.enabled || !this.token) {
      return;
    }
    const url = `https://api.telegram.org/bot${this.token}/sendMessage`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: tgId, text }),
    });
    if (!res.ok) {
      throw new Error(`telegram ${res.status}`);
    }
  }
}

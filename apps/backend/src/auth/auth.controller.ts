import { Body, Controller, Post } from '@nestjs/common';
import { AuthService } from './auth.service';

class TelegramAuthDto {
  initData!: string;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('telegram')
  async loginWithTelegram(@Body() body: TelegramAuthDto) {
    return this.authService.loginWithTelegram(body.initData);
  }
}

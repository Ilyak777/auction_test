import { Body, Controller, Post } from '@nestjs/common';
import { IsString } from 'class-validator';
import { AuthService } from './auth.service';

class TelegramAuthDto {
  @IsString()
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

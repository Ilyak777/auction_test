import { Body, Controller, Post } from '@nestjs/common';
import { IsString } from 'class-validator';
import { ApiBody, ApiProperty, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';

class TelegramAuthDto {
  @ApiProperty({
    description: 'Telegram initData string from WebApp',
    example:
      'query_id=AA...&user=%7B%22id%22%3A123%2C%22username%22%3A%22demo%22%7D&auth_date=1700000000&hash=...',
  })
  @IsString()
  initData!: string;
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('telegram')
  @ApiBody({ type: TelegramAuthDto })
  @ApiResponse({ status: 201, description: 'Login with Telegram' })
  async loginWithTelegram(@Body() body: TelegramAuthDto) {
    return this.authService.loginWithTelegram(body.initData);
  }
}

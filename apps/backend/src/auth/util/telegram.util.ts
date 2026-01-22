import { UnauthorizedException } from '@nestjs/common';
import * as crypto from 'crypto';
import * as qs from 'querystring';

const MAX_AUTH_AGE_SECONDS = 60 * 60 * 24; // 1 day

export function verifyTelegramInitData(initData: string, botToken: string) {
  if (!initData || !botToken) {
    throw new UnauthorizedException('Invalid init data');
  }

  const parsed = qs.parse(initData);
  const hash = parsed.hash as string;
  if (!hash) {
    throw new UnauthorizedException('Missing hash');
  }

  const dataWithoutHash = Object.keys(parsed)
    .filter((key) => key !== 'hash')
    .sort()
    .map((key) => `${key}=${parsed[key]}`)
    .join('\n');

  const secret = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const computed = crypto.createHmac('sha256', secret).update(dataWithoutHash).digest('hex');

  if (computed !== hash) {
    throw new UnauthorizedException('Invalid hash');
  }

  const authDate = Number(parsed.auth_date);
  if (!authDate || Number.isNaN(authDate)) {
    throw new UnauthorizedException('Invalid auth date');
  }

  const now = Math.floor(Date.now() / 1000);
  if (now - authDate > MAX_AUTH_AGE_SECONDS) {
    throw new UnauthorizedException('Auth data expired');
  }

  return parsed;
}

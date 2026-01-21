import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { UserStatus } from '../../users/user.schema';

@Injectable()
export class BannedGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user } = context.switchToHttp().getRequest();
    if (user?.status === UserStatus.BANNED) {
      throw new ForbiddenException('User banned');
    }
    return true;
  }
}

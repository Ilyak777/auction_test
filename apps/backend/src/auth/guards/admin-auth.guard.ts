import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ExecutionContext } from '@nestjs/common/interfaces/features/execution-context.interface';
import { JwtAuthGuard } from './jwt-auth.guard';

@Injectable()
export class AdminAuthGuard extends JwtAuthGuard {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const header = req.headers?.authorization || req.headers?.Authorization;
    const staticToken = process.env.ADMIN_STATIC_TOKEN;
    if (staticToken && typeof header === 'string') {
      const token = header.replace(/^Bearer\s+/i, '').trim();
      if (token && token === staticToken) {
        req.user = {
          id: 'static-admin',
          sub: 'static-admin',
          role: 'SUPERADMIN',
          status: 'ACTIVE',
        };
        return true;
      }
    }

    try {
      const ok = await super.canActivate(context);
      return !!ok;
    } catch (e) {
      throw new UnauthorizedException();
    }
  }
}

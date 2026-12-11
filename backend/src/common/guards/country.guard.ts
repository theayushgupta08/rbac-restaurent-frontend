import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { COUNTRY_KEY } from '../decorators/country.decorator';
import { UserRole } from '@prisma/client';

@Injectable()
export class CountryGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requireCountry = this.reflector.getAllAndOverride<boolean>(
      COUNTRY_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requireCountry) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();
    const request = context.switchToHttp().getRequest();

    // ADMIN has access to all countries
    if (user.role === UserRole.ADMIN) {
      return true;
    }

    // For other roles, check if they're accessing their own country's data
    const requestedCountry = request.params.country || request.body.country || request.query.country;

    if (requestedCountry && requestedCountry !== user.country) {
      throw new ForbiddenException('Access denied: Cannot access data from another country');
    }

    return true;
  }
}

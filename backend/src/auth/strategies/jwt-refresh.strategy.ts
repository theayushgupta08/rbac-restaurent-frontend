import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
// import { PrismaService } from '../../common/prisma/prisma.service';
import { staticUsers } from '../../common/data/static-data';

@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(
  Strategy,
  'jwt-refresh',
) {
  constructor(
    private configService: ConfigService,
    // private prisma: PrismaService,
  ) {
    const secret = configService.get<string>('JWT_SECRET');
    if (!secret) {
      throw new Error(
        'JWT_SECRET is not defined. Please set JWT_SECRET in your .env file.',
      );
    }
    super({
      jwtFromRequest: ExtractJwt.fromBodyField('refreshToken'),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  async validate(payload: any) {
    // Using static data instead of database
    // const user = await this.prisma.user.findUnique({
    //   where: { id: payload.sub },
    //   select: {
    //     id: true,
    //     email: true,
    //     name: true,
    //     role: true,
    //     country: true,
    //   },
    // });

    const user = staticUsers.find(u => u.id === payload.sub);

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return {
      userId: user.id,
      email: user.email,
      role: user.role,
      country: user.country,
    };
  }
}

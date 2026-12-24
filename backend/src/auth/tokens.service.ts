import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { PrismaService } from '../common/prisma/prisma.service';

type TokenType = 'access' | 'refresh';
interface TokenPayload {
  sub: string;
  /** Matches User.tokenVersion; bumping that value revokes every token. */
  ver: number;
  type: TokenType;
}

@Injectable()
export class TokensService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async issue(user: { id: string; tokenVersion: number }) {
    const [accessToken, refreshToken] = await Promise.all([
      this.sign(
        user,
        'access',
        this.config.get('JWT_ACCESS_TOKEN_EXPIRATION') || '15m',
      ),
      this.sign(
        user,
        'refresh',
        this.config.get('JWT_REFRESH_TOKEN_EXPIRATION') || '7d',
      ),
    ]);
    return { accessToken, refreshToken };
  }

  /** Resolves the live user behind a token, or throws 401. */
  async verify(token: string, type: TokenType) {
    let payload: TokenPayload;
    try {
      payload = await this.jwt.verifyAsync<TokenPayload>(token);
    } catch {
      throw new UnauthorizedException('Your session has expired');
    }
    return this.resolve(payload, type);
  }

  async resolve(payload: TokenPayload, type: TokenType) {
    const user =
      payload.type === type
        ? await this.prisma.user.findUnique({
            where: { id: payload.sub },
            select: { id: true, name: true, email: true, tokenVersion: true },
          })
        : null;
    if (!user || user.tokenVersion !== payload.ver) {
      throw new UnauthorizedException('Your session has expired');
    }
    return user;
  }

  private sign(
    user: { id: string; tokenVersion: number },
    type: TokenType,
    expiresIn: string,
  ) {
    const payload: TokenPayload = {
      sub: user.id,
      ver: user.tokenVersion,
      type,
    };
    return this.jwt.signAsync(payload, {
      expiresIn: expiresIn as JwtSignOptions['expiresIn'],
    });
  }
}

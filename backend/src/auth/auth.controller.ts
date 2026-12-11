import { Controller, Post, Body, HttpCode, HttpStatus, Res, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import type { Response, Request } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { Public } from '../common/decorators/public.decorator';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'User login' })
  @ApiResponse({ status: 200, description: 'Login successful', type: AuthResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  async login(
    @Body() loginDto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    const authResponse = await this.authService.login(loginDto);

    // Set HTTP-only cookies for tokens
    // For cross-origin cookies (different ports on localhost), we need special handling
    const isProduction = process.env.NODE_ENV === 'production';
    const isLocalhost = !isProduction && process.env.FRONTEND_URL?.includes('localhost');
    
    // For localhost with different ports, use sameSite: 'none' with secure: false
    // Modern browsers allow this for localhost development
    const cookieOptions = {
      httpOnly: true,
      secure: isProduction, // true in production, false in dev (browsers allow this for localhost)
      sameSite: (isLocalhost ? 'none' : (isProduction ? 'none' : 'lax')) as 'none' | 'lax',
      maxAge: 15 * 60 * 1000, // 15 minutes
      path: '/', // Ensure cookie is available for all paths
    };

    res.cookie('accessToken', authResponse.accessToken, cookieOptions);

    res.cookie('refreshToken', authResponse.refreshToken, {
      ...cookieOptions,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    return authResponse;
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token' })
  @ApiResponse({ status: 200, description: 'Token refreshed', type: AuthResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid refresh token' })
  async refresh(
    @Body() refreshTokenDto: RefreshTokenDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    // Try to get refresh token from cookie first, then from body
    const refreshToken = req.cookies?.refreshToken || refreshTokenDto.refreshToken;

    const authResponse = await this.authService.refreshToken(refreshToken);

    // Update cookies
    const isProduction = process.env.NODE_ENV === 'production';
    const isLocalhost = !isProduction && process.env.FRONTEND_URL?.includes('localhost');
    
    const cookieOptions = {
      httpOnly: true,
      secure: isProduction,
      sameSite: (isLocalhost ? 'none' : (isProduction ? 'none' : 'lax')) as 'none' | 'lax',
      maxAge: 15 * 60 * 1000, // 15 minutes
      path: '/',
    };

    res.cookie('accessToken', authResponse.accessToken, cookieOptions);

    res.cookie('refreshToken', authResponse.refreshToken, {
      ...cookieOptions,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    return authResponse;
  }
}

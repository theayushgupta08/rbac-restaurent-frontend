import type { CookieOptions, Response } from 'express';

const ACCESS_TOKEN_MAX_AGE = 15 * 60 * 1000; // 15 minutes
const REFRESH_TOKEN_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 days

/**
 * Browsers discard `SameSite=None` cookies that are not `Secure`, so the two
 * must change together:
 * - over HTTPS the API may be on another domain, which needs None + Secure;
 * - on localhost, different ports are the same site, so Lax works over HTTP.
 */
export function getAuthCookieOptions(
  env: NodeJS.ProcessEnv = process.env,
): CookieOptions {
  const secure =
    env.NODE_ENV === 'production' ||
    (env.FRONTEND_URL?.startsWith('https://') ?? false);

  return {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/',
  };
}

export function setAuthCookies(
  res: Response,
  tokens: { accessToken: string; refreshToken: string },
): void {
  const options = getAuthCookieOptions();

  res.cookie('accessToken', tokens.accessToken, {
    ...options,
    maxAge: ACCESS_TOKEN_MAX_AGE,
  });
  res.cookie('refreshToken', tokens.refreshToken, {
    ...options,
    maxAge: REFRESH_TOKEN_MAX_AGE,
  });
}

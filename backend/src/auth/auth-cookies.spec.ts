import { getAuthCookieOptions } from './auth-cookies';

describe('getAuthCookieOptions', () => {
  it('uses Lax cookies over plain HTTP in local development', () => {
    expect(
      getAuthCookieOptions({
        NODE_ENV: 'development',
        FRONTEND_URL: 'http://localhost:3001',
      }),
    ).toMatchObject({ secure: false, sameSite: 'lax' });
  });

  it('uses Secure cross-site cookies in production', () => {
    expect(getAuthCookieOptions({ NODE_ENV: 'production' })).toMatchObject({
      secure: true,
      sameSite: 'none',
    });
  });

  it('uses Secure cross-site cookies for an HTTPS frontend without NODE_ENV', () => {
    expect(
      getAuthCookieOptions({ FRONTEND_URL: 'https://app.example.com' }),
    ).toMatchObject({ secure: true, sameSite: 'none' });
  });
});

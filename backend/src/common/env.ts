import { Logger } from '@nestjs/common';

const PLACEHOLDER_SECRET = 'replace-with-a-long-random-secret-before-running';

export const isProduction = () => process.env.NODE_ENV === 'production';

/** Allowed browser origins. The first one is also used to build QR links. */
export function frontendOrigins(): string[] {
  return (process.env.FRONTEND_URL || 'http://localhost:3001')
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

export function assertSafeSecret() {
  const secret = process.env.JWT_SECRET ?? '';
  if (isProduction() && secret === PLACEHOLDER_SECRET) {
    throw new Error('JWT_SECRET still has the example value. Set a real one.');
  }
  if (secret.length < 32) {
    new Logger('Security').warn(
      'JWT_SECRET is shorter than 32 characters. Use a long random value.',
    );
  }
}

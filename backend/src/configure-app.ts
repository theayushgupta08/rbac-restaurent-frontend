import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { frontendOrigins, isProduction } from './common/env';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { TransformInterceptor } from './common/http/transform.interceptor';

/** HTTP setup shared by the server and the end-to-end tests. */
export function configureApp(app: NestExpressApplication) {
  // Rate limits key on the client IP, so the reverse proxy must be trusted.
  app.set(
    'trust proxy',
    Number(process.env.TRUST_PROXY_HOPS ?? (isProduction() ? 1 : 0)),
  );
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  // Dish photos are compressed in the browser and posted as base64 JSON.
  app.useBodyParser('json', { limit: '700kb' });
  app.enableCors({
    origin: frontendOrigins(),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86_400,
  });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new TransformInterceptor());
  app.enableShutdownHooks();
}

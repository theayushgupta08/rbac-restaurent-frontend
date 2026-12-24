import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
} from '@nestjs/common';
import type { Request, Response } from 'express';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const status = exception.getStatus();
    const body = exception.getResponse();
    const message =
      typeof body === 'string'
        ? body
        : ((body as { message?: string | string[] }).message ??
          exception.message);

    http
      .getResponse<Response>()
      .status(status)
      .json({
        statusCode: status,
        timestamp: new Date().toISOString(),
        path: http.getRequest<Request>().url,
        message:
          status === 429
            ? 'Too many attempts. Wait a minute and try again.'
            : message,
      });
  }
}

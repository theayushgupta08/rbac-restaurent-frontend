import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface Response<T> {
  data: T;
}

@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, Response<T>>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<Response<T>> {
    const request = context.switchToHttp().getRequest();
    
    // Skip transformation for auth endpoints that set cookies
    // These endpoints use @Res({ passthrough: true }) and set cookies manually
    const isAuthEndpoint = request.url?.includes('/auth/login') || 
                           request.url?.includes('/auth/refresh');
    
    return next.handle().pipe(
      map((data) => {
        // Skip transformation for auth endpoints to preserve cookie setting
        if (isAuthEndpoint) {
          return data;
        }
        // Otherwise, wrap in standard format
        return {
          data,
          timestamp: new Date().toISOString(),
        };
      }),
    );
  }
}

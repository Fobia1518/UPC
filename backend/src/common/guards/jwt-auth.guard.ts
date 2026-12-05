import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { AuthService } from '../../auth/auth.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

/**
 * Guard global de autenticación (HU-03).
 *
 * Ubicación del token según api-contracts.md §1:
 * - GET/DELETE → header `Authorization: Bearer <token>`
 * - POST/PUT/PATCH → campo `token` en el body
 * Se acepta cualquiera de las dos (el Front envía la que corresponde).
 * Además TODA petición protegida exige el header `X-Jwt-Secret` (D-02).
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractToken(request);
    if (!token) {
      throw new UnauthorizedException(
        'Token ausente: envía Authorization: Bearer (GET/DELETE) o el campo token en el body (POST/PUT/PATCH)',
      );
    }

    const secret = this.authService.getSecret(request);
    const payload = this.authService.verifyToken(token, secret);
    // Disponible para controladores (auditoría: usuario del token)
    (request as Request & { user?: unknown }).user = payload;
    return true;
  }

  private extractToken(request: Request): string | null {
    const authorization = request.headers.authorization;
    if (
      typeof authorization === 'string' &&
      authorization.toLowerCase().startsWith('bearer ')
    ) {
      const token = authorization.slice(7).trim();
      if (token.length > 0) return token;
    }
    const body = request.body as { token?: unknown } | undefined;
    if (typeof body?.token === 'string' && body.token.length > 0) {
      return body.token;
    }
    return null;
  }
}

import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { ROLES_KEY, Role } from '../decorators/roles.decorator';

/**
 * Matriz de permisos (HU-03-AC05 / HU-04-AC04):
 * admin → CRUD completo; manager → solo GET; escritura de manager → 403.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles || roles.length === 0) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const user = (request as Request & { user?: { role?: string } }).user;
    if (!user?.role || !roles.includes(user.role as Role)) {
      throw new ForbiddenException(
        `El rol ${user?.role ?? 'desconocido'} no tiene permiso para esta operación`,
      );
    }
    return true;
  }
}

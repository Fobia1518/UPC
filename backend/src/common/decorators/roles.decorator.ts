import { SetMetadata } from '@nestjs/common';

export type Role = 'admin' | 'manager';

export const ROLES_KEY = 'roles';

/** Restringe la ruta a los roles indicados (403 en caso contrario). */
export const Roles = (...roles: Role[]): MethodDecorator =>
  SetMetadata(ROLES_KEY, roles);

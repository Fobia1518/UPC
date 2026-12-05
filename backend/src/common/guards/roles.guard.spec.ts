import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

describe('RolesGuard (matriz de permisos HU-03/HU-04)', () => {
  function contextWithUser(role?: string): ExecutionContext {
    return {
      switchToHttp: () => ({
        getRequest: () => (role ? { user: { role } } : {}),
      }),
      getHandler: () => undefined,
      getClass: () => undefined,
    } as unknown as ExecutionContext;
  }

  const reflectorWithRoles = (roles: unknown): Reflector =>
    ({ getAllAndOverride: () => roles }) as unknown as Reflector;

  it('sin roles requeridos deja pasar (rutas públicas o sin restricción)', () => {
    const guard = new RolesGuard(reflectorWithRoles(undefined));
    expect(guard.canActivate(contextWithUser('manager'))).toBe(true);
  });

  it('admin puede acceder a rutas de escritura', () => {
    const guard = new RolesGuard(reflectorWithRoles(['admin']));
    expect(guard.canActivate(contextWithUser('admin'))).toBe(true);
  });

  it('manager recibe 403 en rutas de escritura (HU-04-AC04)', () => {
    const guard = new RolesGuard(reflectorWithRoles(['admin']));
    expect(() => guard.canActivate(contextWithUser('manager'))).toThrow(
      ForbiddenException,
    );
  });

  it('sin sesión o con rol desconocido recibe 403', () => {
    const guard = new RolesGuard(reflectorWithRoles(['admin']));
    expect(() => guard.canActivate(contextWithUser(undefined))).toThrow(
      ForbiddenException,
    );
    expect(() => guard.canActivate(contextWithUser('viewer'))).toThrow(
      ForbiddenException,
    );
  });
});

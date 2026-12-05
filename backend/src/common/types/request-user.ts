import { Request } from 'express';

/** Payload del JWT (claims aprobados en D-09). */
export interface AuthUser {
  sub: number;
  username: string;
  role: string;
}

/** Usuario extraído del token por el JwtAuthGuard. */
export function getRequestUser(request: Request): AuthUser {
  return (request as Request & { user?: AuthUser }).user as AuthUser;
}

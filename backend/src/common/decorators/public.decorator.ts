import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Marca rutas sin autenticación (login y health). */
export const Public = (): MethodDecorator => SetMetadata(IS_PUBLIC_KEY, true);

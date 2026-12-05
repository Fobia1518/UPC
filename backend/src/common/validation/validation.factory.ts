import { BadRequestException } from '@nestjs/common';
import { ValidationError } from 'class-validator';

/**
 * Pipe global: solo campos del DTO (whitelist) y errores 400 con `message`
 * en forma de cadena legible (api-contracts.md §1).
 */
export function validationExceptionFactory(
  errors: ValidationError[],
): BadRequestException {
  const messages = errors
    .map((error) => {
      const constraints = error.constraints ?? {};
      // Campo ausente o vacío: basta con el mensaje de obligatoriedad
      // (evita «upcCode must be a string, upcCode es obligatorio…»)
      if (constraints.isNotEmpty) return constraints.isNotEmpty;
      return Object.values(constraints).join(', ');
    })
    .filter(Boolean);
  return new BadRequestException(
    messages.length > 0 ? messages.join('; ') : 'Datos inválidos',
  );
}

import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';

const REASON_PHRASES: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
};

/**
 * Forma estándar de error (api-contracts.md §1):
 * { statusCode, error, message }.
 *
 * D-15: los errores no esperados responden SIEMPRE un 500 genérico al
 * cliente; el detalle técnico (stack) va solo a los logs del servidor,
 * redactando secretos.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const raw = exception.getResponse();
      const body =
        typeof raw === 'string'
          ? { message: raw }
          : (raw as Record<string, unknown>);
      response.status(status).json({
        statusCode: typeof body.statusCode === 'number' ? body.statusCode : status,
        error:
          typeof body.error === 'string'
            ? body.error
            : REASON_PHRASES[status] ?? 'Error',
        message: body.message ?? '',
      });
      return;
    }

    // Error no esperado: detalle técnico SOLO en logs (D-15), redactando secretos
    const detail = exception instanceof Error ? exception.stack ?? exception.message : String(exception);
    // eslint-disable-next-line no-console
    console.error(
      `[${new Date().toISOString()}] ${request.method} ${request.url} → 500\n${this.redact(detail)}`,
    );
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'Error interno del servidor',
    });
  }

  /** Evita volcar secretos conocidos en los logs. */
  private redact(text: string): string {
    const secrets = [
      process.env.JWT_SECRET,
      process.env.NEXT_PUBLIC_JWT_SECRET,
      process.env.POSTGRES_PASSWORD,
    ].filter((s): s is string => Boolean(s && s.length >= 4));
    return secrets.reduce(
      (acc, secret) => acc.split(secret).join('***REDACTED***'),
      text,
    );
  }
}

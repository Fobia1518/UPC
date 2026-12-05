import { ArgumentsHost, BadRequestException } from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter';

describe('AllExceptionsFilter (D-15)', () => {
  let filter: AllExceptionsFilter;
  let response: { status: jest.Mock; json: jest.Mock };
  let host: ArgumentsHost;
  let consoleSpy: jest.SpyInstance;

  beforeEach(() => {
    filter = new AllExceptionsFilter();
    process.env.JWT_SECRET = 'SECRETO123';
    response = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    host = {
      switchToHttp: () => ({
        getResponse: () => response,
        getRequest: () => ({ method: 'GET', url: '/products' }),
      }),
    } as unknown as ArgumentsHost;
    consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    consoleSpy.mockRestore();
    delete process.env.JWT_SECRET;
  });

  it('un error no esperado responde 500 genérico sin detalle técnico', () => {
    filter.catch(new Error('falla interna con secreto SECRETO123'), host);

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith({
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'Error interno del servidor',
    });
    // El detalle queda SOLO en logs y además va redactado
    expect(consoleSpy).toHaveBeenCalled();
    const logged = String(consoleSpy.mock.calls[0][0]);
    expect(logged).toContain('falla interna');
    expect(logged).not.toContain('SECRETO123');
  });

  it('las excepciones HTTP conservan su estado y forma {statusCode, error, message}', () => {
    filter.catch(new BadRequestException('upcCode es obligatorio'), host);

    expect(response.status).toHaveBeenCalledWith(400);
    expect(response.json).toHaveBeenCalledWith({
      statusCode: 400,
      error: 'Bad Request',
      message: 'upcCode es obligatorio',
    });
  });
});

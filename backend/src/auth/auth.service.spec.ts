import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { Request } from 'express';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const secret = 'secreto-de-prueba';
  let service: AuthService;
  const prismaMock = {
    user: { findUnique: jest.fn() },
  } as unknown as { user: { findUnique: jest.Mock } };

  const requestWith = (headers: Record<string, string>): Request =>
    ({ headers }) as Request;

  beforeEach(() => {
    service = new AuthService(prismaMock as never);
  });

  describe('getSecret (D-02)', () => {
    it('devuelve el header X-Jwt-Secret', () => {
      expect(service.getSecret(requestWith({ 'x-jwt-secret': secret }))).toBe(
        secret,
      );
    });

    it('lanza 401 si falta el header', () => {
      expect(() => service.getSecret(requestWith({}))).toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('login', () => {
    it('devuelve un token HS256 con sub/username/role y SIN expiración (D-01)', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        id: 7,
        Username: 'admin@prueba.local',
        Password: await bcrypt.hash('Admin123!', 4),
        Role: 'admin',
      });

      const { accessToken } = await service.login(
        'admin@prueba.local',
        'Admin123!',
        secret,
      );

      const payload = jwt.verify(accessToken, secret, {
        algorithms: ['HS256'],
      }) as jwt.JwtPayload;
      expect(payload.sub).toBe(7);
      expect(payload.username).toBe('admin@prueba.local');
      expect(payload.role).toBe('admin');
      // El token no expira (PDF §7 / DoD HU-03): no lleva claim `exp`
      expect(payload.exp).toBeUndefined();
    });

    it('400 si faltan los parámetros (D-09)', async () => {
      await expect(service.login(undefined, 'x', secret)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.login('user', undefined, secret)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('401 diferenciado cuando el usuario no existe (D-09)', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);
      await expect(
        service.login('nadie@prueba.local', 'x', secret),
      ).rejects.toThrow('Usuario no existe');
    });

    it('401 diferenciado cuando la contraseña es incorrecta (D-09)', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        id: 1,
        Username: 'admin@prueba.local',
        Password: await bcrypt.hash('Admin123!', 4),
        Role: 'admin',
      });
      await expect(
        service.login('admin@prueba.local', 'OtraClave!', secret),
      ).rejects.toThrow('Contraseña incorrecta');
    });
  });

  describe('verifyToken', () => {
    it('acepta un token firmado con el mismo secreto', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        id: 3,
        Username: 'manager@prueba.local',
        Password: await bcrypt.hash('Manager123!', 4),
        Role: 'manager',
      });
      const { accessToken } = await service.login(
        'manager@prueba.local',
        'Manager123!',
        secret,
      );
      expect(service.verifyToken(accessToken, secret)).toMatchObject({
        sub: 3,
        username: 'manager@prueba.local',
        role: 'manager',
      });
    });

    it('401 con secreto distinto', async () => {
      const token = jwt.sign({ sub: 1, username: 'a', role: 'admin' }, secret, {
        algorithm: 'HS256',
      });
      expect(() => service.verifyToken(token, 'otro-secreto')).toThrow(
        'Token inválido',
      );
    });

    it('401 con token manipulado', () => {
      const token = jwt.sign({ sub: 1, role: 'admin' }, 'secreto-a', {
        algorithm: 'HS256',
      });
      expect(() => service.verifyToken(token, 'secreto-b')).toThrow(
        UnauthorizedException,
      );
    });
  });
});

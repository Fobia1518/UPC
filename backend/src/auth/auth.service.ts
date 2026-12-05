import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';

export interface JwtPayload {
  sub: number;
  username: string;
  role: string;
}

/**
 * AuthService (D-02): TODA la lógica del secreto `X-Jwt-Secret` vive aquí.
 * El Front envía el secreto en el header y la API firma/valida con ese valor.
 * Adaptación insegura para producción (quien controla el header controla la
 * firma): documentada en decisions.md D-02 y en el README.
 */
@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  /** Secreto recibido en el header X-Jwt-Secret (obligatorio, D-02). */
  getSecret(request: Request): string {
    const raw = request.headers['x-jwt-secret'];
    const secret = Array.isArray(raw) ? raw[0] : raw;
    if (!secret) {
      throw new UnauthorizedException('Falta el header X-Jwt-Secret');
    }
    return secret;
  }

  /**
   * GET /auth/login?username=…&password=… (credenciales en query string, PDF §7).
   * - 400 si faltan parámetros (D-09).
   * - 401 diferenciando «Usuario no existe» vs «Contraseña incorrecta» (D-09).
   * - JWT HS256 con claims sub/username/role y SIN expiración (D-01).
   */
  async login(
    username: string | undefined,
    password: string | undefined,
    secret: string,
  ): Promise<{ accessToken: string }> {
    if (!username || !password) {
      throw new BadRequestException(
        'Los parámetros username y password son obligatorios',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { Username: username },
    });
    if (!user) {
      throw new UnauthorizedException('Usuario no existe');
    }

    const valid = await bcrypt.compare(password, user.Password);
    if (!valid) {
      throw new UnauthorizedException('Contraseña incorrecta');
    }

    const accessToken = jwt.sign(
      { sub: user.id, username: user.Username, role: user.Role },
      secret,
      { algorithm: 'HS256' }, // sin expiresIn: el token no expira (D-01)
    );
    return { accessToken };
  }

  /** Verifica el token con el secreto de la petición. Lanza 401 si no vale. */
  verifyToken(token: string, secret: string): JwtPayload {
    try {
      const payload = jwt.verify(token, secret, {
        algorithms: ['HS256'],
      }) as jwt.JwtPayload;
      return {
        sub: Number(payload.sub),
        username: String(payload.username ?? ''),
        role: String(payload.role ?? ''),
      };
    } catch {
      throw new UnauthorizedException('Token inválido');
    }
  }
}

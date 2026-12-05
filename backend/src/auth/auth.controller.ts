import { Controller, Get, Query, Req } from '@nestjs/common';
import { Request } from 'express';
import { Public } from '../common/decorators/public.decorator';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /** GET /auth/login?username=…&password=… (PDF §9) + header X-Jwt-Secret. */
  @Public()
  @Get('login')
  login(
    @Query('username') username?: string,
    @Query('password') password?: string,
    @Req() request?: Request,
  ): Promise<{ accessToken: string }> {
    const secret = this.authService.getSecret(request as Request);
    return this.authService.login(username, password, secret);
  }
}

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  // CORS abierto: la API acepta peticiones desde cualquier origen (PDF §7 HU-03 nota técnica)
  // Riesgo documentado: no apto para producción, pero exigido por el enunciado
  app.enableCors({ origin: true });

  const port = Number(process.env.PORT ?? 3000);
  // Escucha en todas las interfaces: obligatorio dentro del contenedor Docker
  await app.listen(port, '0.0.0.0');
  // eslint-disable-next-line no-console
  console.log(`API escuchando en http://localhost:${port} (CORS: abierto a cualquier origen)`);
}

void bootstrap();

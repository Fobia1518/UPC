import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

/**
 * Seed idempotente de usuarios demo (HU-01-AC06).
 * - Se ejecuta tras cada `prisma migrate deploy` (entrypoint del contenedor) o con `npm run db:seed`.
 * - Solo crea si no existe: nunca pisa la contraseña ya hasheada (bcrypt, D-07).
 * - Contraseñas en claro SOLO como valor demo documentado en el README (D-04).
 */
const prisma = new PrismaClient();

const DEMO_USERS = [
  { Username: 'admin@prueba.local', Password: 'Admin123!', Role: 'admin' },
  { Username: 'manager@prueba.local', Password: 'Manager123!', Role: 'manager' },
] as const;

async function main(): Promise<void> {
  for (const user of DEMO_USERS) {
    const existing = await prisma.user.findUnique({
      where: { Username: user.Username },
    });

    if (existing) {
      // Idempotencia: no re-hashear ni sobrescribir en cada arranque
      if (existing.Role !== user.Role) {
        await prisma.user.update({
          where: { Username: user.Username },
          data: { Role: user.Role },
        });
      }
      console.log(`[seed] Usuario ya existente: ${user.Username} (${user.Role})`);
      continue;
    }

    const passwordHash = await bcrypt.hash(user.Password, 10);
    await prisma.user.create({
      data: { ...user, Password: passwordHash },
    });
    console.log(`[seed] Usuario creado: ${user.Username} (${user.Role})`);
  }

  const total = await prisma.user.count();
  console.log(`[seed] Total de usuarios en BD: ${total}`);
}

main()
  .catch((error: unknown) => {
    console.error('[seed] Error:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

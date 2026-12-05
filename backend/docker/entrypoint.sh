#!/bin/sh
# Arranque controlado del backend (D-03):
# 1) migraciones Prisma de forma secuencial y única (sin ejecuciones concurrentes)
# 2) seed idempotente de usuarios demo
# 3) servidor NestJS
set -e

echo "[entrypoint] Aplicando migraciones Prisma (migrate deploy)..."
npx prisma migrate deploy

echo "[entrypoint] Sembrando usuarios demo (idempotente)..."
node dist/seed.js

echo "[entrypoint] Arrancando API en el puerto ${PORT:-3000}..."
exec node dist/main.js

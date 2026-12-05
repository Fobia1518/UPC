# UPCSoft — Catálogo de Productos UPC

Prueba técnica: aplicación full-stack que carga `data/productos.csv` en PostgreSQL y expone un CRUD de productos con autenticación JWT y roles (`admin` / `manager`).

| Capa | Tecnología |
|---|---|
| Base de datos | PostgreSQL 16 (contenedor `database`) |
| API | NestJS + TypeScript + Prisma (contenedor `backend`) |
| Frontend | Next.js + React + TypeScript (contenedor `frontend`) |
| Orquestación | Docker Compose (3 contenedores, healthchecks en cascada) |

## Arranque rápido

```bash
docker compose up --build
```

| Servicio | URL | Puerto |
|---|---|---|
| Frontend | http://localhost:3001 | 3001 |
| API | http://localhost:3000 | 3000 |
| Health API | http://localhost:3000/health | 3000 |
| PostgreSQL | `database:5432` (red interna), `localhost:5432` desde Windows | 5432 |

Detener (los datos de PostgreSQL **se conservan** en el volumen `upcsoft-postgres-data`):

```bash
docker compose down
# No usar `docker compose down -v` como procedimiento habitual: borraría el volumen.
```

**Nota:** el contenedor de base de datos se llama `upcsoft-database` (no `prueba-upc-db` como en el PDF original; decisión D-03). Para acceder a PostgreSQL:

```bash
docker compose exec database psql -U prueba -d productos_upc
```

El backend aplica las migraciones Prisma (`prisma migrate deploy`) y siembra los usuarios demo de forma idempotente **antes** de arrancar (entrypoint `backend/docker/entrypoint.sh`).

## Credenciales demo

| Usuario | Contraseña | Rol |
|---|---|---|
| `admin@prueba.local` | `Admin123!` | admin (CRUD completo) |
| `manager@prueba.local` | `Manager123!` | manager (solo GET) |

**Ejemplo de login:**

```bash
curl -X GET "http://localhost:3000/auth/login?username=admin@prueba.local&password=Admin123!" \
  -H "X-Jwt-Secret: cambia-este-secreto"
```

Respuesta:

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

## Carga inicial del CSV (comando CLI)

La importación de `data/productos.csv` se ejecuta como **comando CLI** (decisión D-11; no hay `POST /load`) con trazabilidad completa: `120 = 108 cargados + 12 en cuarentena`, sin descartar registros silenciosamente.

```bash
# Dentro del contenedor (el CSV está montado en /app/data, solo lectura):
docker compose exec backend node dist/import/import-cli.js data/productos.csv

# O en local, tras `npm run build`:
npm.cmd run import
```

El resumen imprime leídas = cargadas + cuarentena, el desglose por motivo, los warnings y los totales en BD. Es idempotente: un archivo con el mismo SHA-256 ya importado no se vuelve a procesar.

## Pruebas unitarias

```bash
cd backend
npm.cmd test        # jest: 32 pruebas (auditoría CSV 108/12, auth, CRUD, errores 500, roles)

cd ../frontend
npm.cmd test        # jest: 9 pruebas (validación de formulario y doble chequeo de UPC)
```

## Desarrollo local (sin Docker)

Requisitos: Node.js 22 LTS, npm (en Windows usar `npm.cmd`; `npm.ps1` puede estar bloqueado por política de ejecución).

```bash
# API ( necesita PostgreSQL en localhost:5432 o DATABASE_URL ajustada )
cd backend
npm.cmd install
npm.cmd run db:generate     # genera el cliente Prisma
npm.cmd run db:migrate      # aplica migraciones
npm.cmd run build && npm.cmd run db:seed   # usuarios demo
npm.cmd run start:dev
npm.cmd test                              # pruebas unitarias

# Front
cd frontend
npm.cmd install
npm.cmd run dev             # http://localhost:3001
npm.cmd test                # pruebas unitarias de validación
```

## Frontend (Next.js)

- **Login** (`/login`): `GET /auth/login` con el header `X-Jwt-Secret`; guarda el `accessToken` en `localStorage`, muestra los 401 diferenciados («Usuario no existe» / «Contraseña incorrecta») y redirige al catálogo.
- **Catálogo** (`/products`): tabla con descripción, UPC, categoría, subcategoría, fecha de alta y de modificación; búsqueda en vivo, estados de carga/vacío/error; el **manager solo ve «Ver»** (sin crear, editar ni eliminar).
- **Detalle** (`/products/:id`): información completa con auditoría; acciones de editar/eliminar solo para admin.
- **Crear/Editar** (solo admin): selects dependientes (categoría → subcategoría, al cambiar se limpia la selección), validación en el Front idéntica a la API, **doble chequeo de UPC duplicado** contra el listado completo (excluye el propio producto en edición), confirmación antes de guardar y envío de `DateAdded/AddedBy/UpdatedDate/ModifiedBy`.
- **Eliminar** (solo admin): confirmación y `DELETE /products/:id` → `204`.
- Cliente HTTP centralizado en `src/lib/api.ts`: `X-Jwt-Secret` en todas las peticiones, Bearer en GET/DELETE, `token` en el body de escrituras, y limpieza automática del token ante un 401.
- Riesgo documentado (D-02): `NEXT_PUBLIC_JWT_SECRET` expone el secreto al navegador; no usar valores reales en producción.

## Estructura

```text
backend/            NestJS + Prisma (schema, migraciones, seed, entrypoint Docker)
frontend/           Next.js (app router en src/app)
data/productos.csv  Fuente oficial de datos (no modificar)
docs/               PDF de la prueba + matriz de aceptación
ia/                 Planificación: arquitectura, decisiones, contratos, prompts
docker-compose.yml  Orquestación de los 3 contenedores
.env.example        Plantilla de variables de entorno (copiar a .env local, NO trackear)
```

## Supuestos y decisiones

Todas las decisiones (D-01…D-15) están **aprobadas y documentadas** en [`ia/planes/decisions.md`](ia/planes/decisions.md); la arquitectura completa en [`ia/planes/architecture.md`](ia/planes/architecture.md) y los contratos exactos de la API en [`ia/planes/api-contracts.md`](ia/planes/api-contracts.md).

Desviaciones respecto al PDF (aprobadas por el responsable):

- **D-01** El JWT **no expira** (requisito del PDF); `JWT_EXPIRES_IN` queda documentada pero sin usar.
- **D-02** El secreto viaja en el header `X-Jwt-Secret` y se valida/firma en un único `AuthService`. **Adaptación insegura para producción**: quien controla el header controla la firma. Riesgo asumido y documentado.
- **D-04 REVERTIDA** ~~El `.env` demo se incluye en el repositorio~~ → **Descartado por seguridad**: El PDF §10 pedía explícitamente "incluye tu archivo `.env` en el repositorio para que el evaluador pueda levantar el proyecto sin configurar nada". Sin embargo, se decidió **NO incluir `.env`** en el repositorio por buenas prácticas de seguridad. El archivo `.env` contiene variables de entorno sensibles (credenciales de BD, secretos JWT) y no debe trackearse en Git, incluso con valores demo. El evaluador debe copiar `.env.example` a `.env` localmente antes de ejecutar `docker compose up`. Esta decisión prioriza la seguridad sobre la conveniencia.
- **D-05** `UpcCode` es `VARCHAR(12)` (no numérico) para conservar ceros iniciales.
- **D-07** Contraseñas con **bcrypt**; se desvía del requisito de legibilidad en BD del PDF.
- **D-08** Borrado REST: `DELETE /products/:id` → `204` (el PDF proponía `GET /products/:id/delete`).
- **D-11** Importación por CLI; no se implementa `POST /load`.
- **D-15** Los errores `500` devuelven una respuesta genérica; el detalle técnico queda solo en logs.

Otros patrones pedidos por el enunciado que **sí se implementan** (riesgos conocidos, no recomendables para producción): credenciales en query string en el login, CORS abierto y secreto JWT compartido con el navegador.

Ver también: [`docs/requirements-acceptance-checklist.md`](docs/requirements-acceptance-checklist.md) (matriz de aceptación) y [`ia/README.md`](ia/README.md) (flujo de agentes).

## Licencia

Apache-2.0 (ver [`LICENSE`](LICENSE)).

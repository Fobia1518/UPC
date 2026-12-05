# Decisiones y discrepancias — Catálogo de Productos UPC

- **Estado: TODAS LAS DECISIONES APROBADAS por el responsable (2026-12-05).** D-01…D-07 y D-09…D-14 aprobadas con las instrucciones recogidas en §B; D-08 y D-15 aprobadas previamente. **No quedan decisiones bloqueantes.**
- **Fecha de aprobación global:** 2026-12-05
- **Fuente de verdad:** `docs/PruebaTecnica_Productos_UPC.pdf`. Citas literales entrecomilladas; «matriz» = `docs/requirements-acceptance-checklist.md`.
- **Contratos congelados:** `ia/planes/api-contracts.md` (los usarán backend y frontend en la Fase 2+).

## A. Resultado del contraste PDF ↔ matriz

**Conclusión: los 31 criterios de aceptación de la matriz (HU-01: 6, HU-02: 10, HU-03: 6, HU-04: 4; extras HU-E1: 2, HU-E2: 2, HU-E3: 1) coinciden con el PDF §8.** Se verificaron uno a uno historia, criterio, definición de hecho, roles, códigos HTTP (400 Front+API, 401, 403, 404), validaciones (obligatorios, UPC único, subcategoría ∈ categoría, chequeo previo de duplicado en Front), token en body (HU-02-AC09), error técnico completo (HU-02-AC10), localStorage y `X-Jwt-Secret` (HU-03-AC04), «el token no expira» y los endpoints de §9 (incl. `PUT` o `PATCH` y `POST /load` condicional sin token).

**Ediciones aplicadas en la matriz (2026-12-05):**

1. Tras D-08/D-15: HU-02-AC09, HU-02-AC10, tabla de endpoints, cabecera y lista de riesgos (con el texto original del PDF conservado como contexto).
2. Tras la aprobación global: cabecera actualizada; HU-01-AC03/AC05 y DoD HU-01 ya coinciden con D-06/D-11 sin necesidad de cambio; `POST /load` marcado `NOT_APPLICABLE` (D-11: CLI como mecanismo único; el PDF permite «script o endpoint»). El resto de criterios permanece intacto.

Las diferencias restantes del §B son omisiones de trazabilidad del PDF que no alteran ACs (puertos, pesos, entregables): se recogen en el README y en este documento, sin tocar criterios.

## B. Decisiones — estado final y contenido de cada aprobación

### D-01 — Expiración del JWT — **APROBADA (2026-12-05): JWT sin expiración**

- Instrucción del responsable: seguir el requisito del PDF (§7 y DoD HU-03: «El token no expira»); firmar sin `expiresIn`.
- Discrepancia documentada: `.env.example` incluye `JWT_EXPIRES_IN=1h`; la variable se conserva en el entorno **marcada como NO usada** (comentario explícito en `.env`/`.env.example` y nota en README). Un token generado no lleva `exp`.

### D-02 — Origen del secreto JWT — **APROBADA (2026-12-05): `X-Jwt-Secret` del request, encapsulado en AuthService**

- Instrucción: seguir el mecanismo del PDF — el Front envía `X-Jwt-Secret` (valor de `NEXT_PUBLIC_JWT_SECRET`) y la API firma/valida con el secreto recibido; encapsular toda esa lógica en un **único `AuthService`** para poder sustituirlo después por secreto de servidor sin tocar controladores.
- Documentación obligatoria: registrar explícitamente que es una **adaptación insegura para producción** (quien controla el header controla la firma → forjado de tokens). Riesgo en `README.md` §Supuestos y en `decisions.md` §D.

### D-03 — Docker Compose y arquitectura de contenedores — **APROBADA (2026-12-05): tres contenedores**

Instrucción completa del responsable (aplicada en `docker-compose.yml`, Fase 2):

- **Tres servicios independientes:** `database` (PostgreSQL 16), `backend` (NestJS + TypeScript + Prisma), `frontend` (Next.js + React + TypeScript).
- **Orden y healthchecks:** PostgreSQL primero con healthcheck que compruebe que acepta conexiones (`pg_isready`); backend `depends_on: database: condition: service_healthy`; frontend `depends_on: backend: condition: service_healthy` (healthcheck del `/health` de NestJS).
- **Red:** los tres comparten una red interna de Compose; el backend se conecta a la BD por el **nombre del servicio `database`**, nunca `localhost`; el frontend consume la API con una **URL accesible desde el navegador** (`NEXT_PUBLIC_API_URL=http://localhost:3000`), jamás el nombre interno del contenedor.
- **CORS y variables** configuradas para la comunicación front↔back.
- **Persistencia y config:** volumen Docker con nombre para PostgreSQL (los datos sobreviven a `docker compose down`); variables de entorno por servicio; puertos publicados para acceso desde Windows (5432, 3000, 3001); endpoint `/health` en NestJS usado como healthcheck; **migraciones Prisma ejecutadas de forma controlada antes de arrancar el backend** (un solo proceso, `prisma migrate deploy`, sin ejecuciones concurrentes).
- **Ejecución:** `docker compose up --build` / `docker compose down`; **no** usar `docker compose down -v` como procedimiento habitual ni eliminar volúmenes automáticamente.
- Objetivo declarado: entorno reproducible, desacoplado y sencillo de ejecutar para desarrollo y evaluación.

Nota: esto sustituye al alcance «solo BD en Docker» propuesto en la Fase 1; Adminer queda fuera del alcance por simplicidad.

### D-04 — `.env` en el repositorio — **REVERTIDA (2026-12-05): `.env` excluido por seguridad**

- ~~Incluir `.env` con los valores demo del enunciado para que el evaluador ejecute el proyecto sin configurar nada.~~ **Descartado por seguridad**: el `.env` contiene credenciales (aunque demo) y no debe trackearse.
- `.gitignore` excluye `.env`, `backend/.env`, `.env.local` y `.env.*.local`. El evaluador debe copiar `.env.example` a `.env` localmente.
- `ia/README.md` y documentación actualizados para reflejar esta práctica segura.

### D-05 — Tipo físico de `UpcCode` — **APROBADA (2026-12-05): `VARCHAR(12)`**

- `VARCHAR(12)` en PostgreSQL/Prisma, preservando ceros iniciales, con validación `^\d{12}$` en API e importación, y restricción UNIQUE. Desviación documentada frente a «campo numérico» del PDF (un `BIGINT` perdería el `0` inicial de `010433218194` y rompería el dato).

### D-06 — «Todas las filas» vs reglas — **APROBADA (2026-12-05): cuarentena trazable 108/12**

- Importación con trazabilidad completa: **108 registros válidos y 12 en cuarentena** según la auditoría de Fase 1 (`architecture.md` §4–5), con crudo, línea y motivo por fila. **No descartar registros silenciosamente.** Resumen reconciliado `120 = 108 + 12`.

### D-07 — Contraseñas — **APROBADA (2026-12-05): bcrypt**

- Almacenar contraseñas con **bcrypt**; documentar expresamente la **desviación frente al requisito de legibilidad del PDF §7** («pueda leerse desde la base de datos»). Soporte = acceder a la BD con herramientas admin, no texto plano. Los usuarios no se exponen por la API.

### D-08 — Borrado REST — **APROBADA (2026-12-05, previa): `DELETE /products/:id` → `204`** (sin cambios)

### D-09 — Convenciones de contratos API — **APROBADA (2026-12-05): propuestas de `architecture.md` §7**

- Claim de rol `role` (junto a `sub`, `username`) en el JWT; sin `exp` (D-01).
- `GET /categories` → `200 [{categoryCode}]`; `GET /categories/:categoryCode/subcategories` → `200 [{subCategoryCode, categoryCode}]`.
- UPC duplicado → **409**; login sin parámetros → **400**; credenciales inválidas → **401 diferenciado** (usuario inexistente vs contraseña incorrecta).
- Fechas `YYYY-MM-DDTHH:mm:ssZ` sin milisegundos; `PUT` y `PATCH` equivalentes; borrado `204` sin cuerpo (D-08).
- Todo detallado y congelado en `ia/planes/api-contracts.md`.

### D-10 — PK de producto — **APROBADA (2026-12-05): `id` autoincremental + `SourceId`**

- PK `id` autoincremental usada en `/products/:id`; campo `SourceId` (nullable, no único) conserva el `Id` original del CSV para trazabilidad y se expone en la API.

### D-11 — Mecanismo de importación — **APROBADA (2026-12-05): comando CLI**

- Importación mediante **comando CLI** documentado en el README (mechanismo único de la entrega). **No se implementa `POST /load`** (matriz: `NOT_APPLICABLE`, justificado: el PDF §9 y la DoD HU-01 permiten «script o endpoint»).

### D-12 — Reglas de validación y normalización — **APROBADA (2026-12-05): propuestas de `architecture.md` §5**

- Descripción vacía → cuarentena; checksum UPC-A no exigible → warning, carga; `UpdatedDate < DateAdded` → warning, carga; `trim` y mayúsculas en códigos → normalización con warning; **prohibido inventar o corregir datos** (ceros, `4.24E+11`, letra O, 30-FEB, categorías por prefijo); fila de 10 columnas → cuarentena sin reparar desplazamientos.

### D-13 — Entorno local — **APROBADA (2026-12-05): Node 22 LTS + `npm.cmd`**

- Usar **Node.js 22 LTS** (imágenes `node:22` en Docker; en Windows, `npm.cmd` para evitar el bloqueo de `npm.ps1`). El Node 26.5.0 del host no se usa para el stack. Repo git: inicializar en Fase 2 con historial incremental (el PDF §10 evalúa commits).

### D-14 — Campos de auditoría — **APROBADA (2026-12-05): aceptar los del Front con defaults**

- Aceptar `DateAdded/AddedBy/UpdatedDate/ModifiedBy` enviados por el frontend (HU-02-AC07) aplicando las validaciones y defaults documentados en `api-contracts.md`: alta = ahora/usuario del token si faltan; edición conserva `DateAdded/AddedBy` si no vienen y actualiza `UpdatedDate/ModifiedBy`.

### D-15 — Errores 500 — **APROBADA (2026-12-05, previa): `500` genérico, detalle solo en logs** (sin cambios)

## C. Arquitectura congelada (aprobada)

Monolito modular NestJS + Next.js en **tres contenedores Docker Compose** (D-03): `database` (PG16 + volumen + healthcheck), `backend` (Nest + Prisma, migra antes de arrancar, expone `/health`), `frontend` (Next, espera backend healthy). Módulos backend: Auth/Users/Products/Categories/Import/Health/Prisma/Common. Prisma + migraciones reproducibles; categoría/subcategoría solo lectura; `subcategories.SubCategoryCode` PK con FK; producto referencia solo la subcategoría; importación CLI con cuarentena 108/12 e idempotente; JSON plano; fechas UTC `…Z` sin milisegundos; `PUT`≡`PATCH`; errores `{statusCode, message}` con 500 genérico (D-15); JWT HS256 sin `exp` (D-01) firmado con `X-Jwt-Secret` vía `AuthService` (D-02); `UpcCode VARCHAR(12)` (D-05); PK subrogada + `SourceId` (D-10); contraseñas bcrypt (D-07). Contratos exactos: `ia/planes/api-contracts.md`.

## D. Riesgos residuales asumidos (patrones del PDF que sí se cumplen)

Contraseña en query string (queda en logs), secreto JWT compartido con navegador (D-02, aislado en AuthService), token sin expiración (D-01), CORS abierto, ~~`.env` demo en el repo~~ **descartado por seguridad** (D-04 revertida). Descartados por decisión: borrado por GET (D-08) y detalle técnico en errores (D-15); contraseñas legibles sustituidas por bcrypt (D-07). Mitigación: documentar en README §Supuestos y defender en la entrevista; no presentar estos patrones como buena práctica de producción.

**Fase 1 completada. Todas las decisiones están aprobadas; inicia la Fase 2 (configuración inicial) según `architecture.md` §10.**

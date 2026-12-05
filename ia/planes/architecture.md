# Arquitectura — Catálogo de Productos UPC (APROBADA)

- **Estado:** **APROBADA por el responsable (2026-12-05).** Todas las decisiones D-01…D-15 resueltas en `ia/planes/decisions.md`; contratos congelados en `ia/planes/api-contracts.md`. Fase 2 (configuración inicial) en curso.
- **Fecha:** 2026-12-05 (aprobación global)
- **Rol:** Principal Software Architect / Tech Lead.
- **Fuente de verdad:** `docs/PruebaTecnica_Productos_UPC.pdf` (11 págs., v1.0, 26-11-2026). La matriz `docs/requirements-acceptance-checklist.md` se contrastó contra el PDF: ver §2 y `decisions.md`.
- **Cambios sobre el PDF (aprobados):** D-08 (DELETE→204), D-15 (500 genérico), D-01 (JWT sin expirar, `JWT_EXPIRES_IN` no usado), D-02 (`X-Jwt-Secret` vía AuthService), D-05 (`VARCHAR(12)`), D-06/D-12 (cuarentena 108/12), D-07 (bcrypt), D-11 (CLI, sin `POST /load`), D-03 (Docker de 3 contenedores).

---

## 1. Qué se entiende de la prueba

Construir una aplicación full-stack que:

1. Cargue `data/productos.csv` (fuente oficial) en PostgreSQL creando **Categoría → SubCategoría → Producto**.
2. Exponga una API **NestJS + TypeScript** para CRUD de productos, consulta (solo lectura) de categorías/subcategorías y login JWT.
3. Ofrezca un Front **Next.js + React + TypeScript** con login, listado/detalle, crear/editar y eliminar productos.
4. Diferencie roles: **admin** CRUD completo; **manager** solo GET (la autorización real vive en API, no solo en Front).
5. Cumpla contratos deliberadamente peculiares del enunciado (login por GET con credenciales en query, `X-Jwt-Secret`, token en body en crear/editar, JWT HS256 **sin expiración**), con dos excepciones **ya decididas por el responsable** pese al PDF: borrado REST estándar `DELETE /products/:id` → **204** (D-08) y errores 500 sin detalle técnico expuesto al cliente (D-15). El resto de peculiaridades se implementan como pide el PDF y se documenta el riesgo (ver `decisions.md`).

Stack obligatorio (PDF §3): Node.js 20/22 LTS + NestJS, React + Next.js, PostgreSQL con el compose entregado. ORM de libre elección → **Prisma** (pedido del usuario y de los prompts `ia/prompts/`).

Puertos del PDF §2: PostgreSQL 5432, API **3000**, Front **3001**, Adminer 8080 opcional. Contenedor DB esperado: `prueba-upc-db`, BD `productos_upc`, usuario `prueba`. Usuarios demo: `admin@prueba.local` (admin) y `manager@prueba.local` (manager).

Historias obligatorias HU-01…HU-04 (26 criterios) + extras HU-E1…E3 (5). Todo sigue en `NOT_STARTED`: no hay implementación ni evidencia todavía.

## 2. Resultado del contraste PDF ↔ matriz (resumen)

Detalle completo, con citas, en `ia/planes/decisions.md`. Conclusión:

- **Los 31 criterios de aceptación de la matriz reproducen fielmente el PDF §8** (HU-01: 6, HU-02: 10, HU-03: 6 + DoD, HU-04: 4; extras 2+2+1). No se halló ninguna AC que contradiga al PDF; los estados `NOT_STARTED` son correctos. Ediciones aplicadas (2026-12-05): HU-02-AC09/AC10, tabla de endpoints, cabecera y riesgos (D-08/D-15); `POST /load` → `NOT_APPLICABLE` (D-11). El resto de criterios permanece intacto.
- Las discrepancias encontradas en Fase 1 quedaron **todas resueltas** (detalle y texto del PDF en `decisions.md` §B):
  1. `JWT_EXPIRES_IN=1h` vs «el token no expira» → **D-01: sin expiración**; la variable se conserva marcada como no usada.
  2. Secreto JWT en header vs de servidor → **D-02: `X-Jwt-Secret` encapsulado en AuthService** (adaptación insegura documentada).
  3. `UpcCode` texto vs numérico → **D-05: `VARCHAR(12)`** con validación `^\d{12}$`.
  4. «Todas las filas» vs unicidad → **D-06/D-12: cuarentena trazable 108/12**, sin inventar datos.
  5. Contraseñas legibles → **D-07: bcrypt** con desviación documentada.
  6. Borrado por GET con body / detalle en 500 → **D-08/D-15** (ya aplicados en la matriz).
  7. Archivos vacíos → **D-03: compose de 3 contenedores** (database/backend/frontend, healthchecks y volumen); **~~D-04: `.env` demo en el repo~~ REVERTIDA por seguridad**; README y `.gitignore` se escriben en Fase 2.
  8. Omisiones de trazabilidad del PDF (puertos, pesos, entregables): se recogen en README y `decisions.md`, sin alterar ACs.

## 3. Arquitectura aprobada (monolito modular en 3 contenedores)

Sin microservicios: un backend NestJS modular y un frontend Next.js, cada uno en su contenedor, y PostgreSQL 16 en un tercero (D-03), todo sobre una red interna de Compose. Prisma como ORM (compatible con PG16). Node 22 LTS en las imágenes (D-13).

```text
Navegador del usuario (Windows)
  │  http://localhost:3001  (Front Next.js, contenedor "frontend")
  │  fetch con X-Jwt-Secret; Authorization Bearer en GET y DELETE; token en body solo en crear/editar
  │  NEXT_PUBLIC_API_URL=http://localhost:3000  ← URL pública, no el nombre del contenedor
  ▼
API NestJS :3000 (contenedor "backend", expone /health)
  │  módulos: Auth ──► Users
  │           Products ──► Categories
  │           Import (CLI CSV + cuarentena)   Health (HU-E2)
  │  Prisma: migrate deploy controlado antes del arranque
  └─► PostgreSQL 16 (contenedor "database", servicio "database" en la red,
        healthcheck pg_isready, volumen persistente, :5432 publicado)
```

Cadena de dependencias: `database` healthy → arranca `backend` (migra y expone `/health`) → `frontend` espera `backend` healthy. El backend usa `DATABASE_URL` con host `database` (nunca `localhost`); el frontend solo habla con `http://localhost:3000` desde el navegador; CORS configurado para `http://localhost:3001`.

Módulos backend propuestos (`backend/src/`): `auth` (login/guards), `users`, `products`, `categories`, `load/import` (servicio de importación + comando CLI), `health` (extra), `prisma`, `common` (errores, guards de rol, serialización de fechas). DTOs con validación en servidor; CORS abierto según PDF §HU-03 («aceptar peticiones desde cualquier origen») documentando el riesgo.

Frontend propuesto (`frontend/src/`): rutas `app/login`, `app/products` (listado + detalle + confirmación de borrado) y formulario crear/editar reutilizando un solo componente (`app/products/new` y `app/products/[id]/edit`); `lib/api.ts` (cliente HTTP centralizado: siempre `X-Jwt-Secret`; Bearer en GET; `token` en body en escrituras), `lib/auth.ts` (leer/guardar `accessToken` en `localStorage`, extraer rol del payload **sin verificar** — la verificación es de la API —, logout). Selectores dependientes categoría→subcategoría (AC06; cubre HU-E3). El manager no ve acciones de escritura; aun así la API responde 403 ante intentos directos.

Estructura de carpetas y propiedad (sin solapes entre agentes, prompts 00–04):

| Ámbito | Backend (prompt 01) | Frontend (prompt 02) | QA (prompt 03) |
|---|---|---|---|
| Carpetas | `backend/` | `frontend/` | `ia/planes/qa-report.md`, matriz |
| Prohibido | Front, CSV original | Backend, BD, CSV | Cambios de alcance |

## 4. Auditoría del CSV (`data/productos.csv`, sin modificar)

SHA-256 `7166e20c…e49` (registrado para trazabilidad). UTF-8 **sin BOM**, separador coma, fin de línea LF, comillas RFC-4180 correctas en 2 filas (líneas 67 y 72: coma y comillas dentro de la descripción). **121 líneas físicas = 1 encabezado + 120 filas de datos.** Encabezado exacto del PDF §4, en orden: `Id, UpcDescription, UpcCode, CategoryCode, SubCategoryCode, DateAdded, UpdatedDate, AddedBy, ModifiedBy`.

| Columna | Vacios | Únicos | Observaciones |
|---|---|---|---|
| Id | 0 | 118 | Enteros 1–118, **sin faltantes** en la secuencia; duplicados: `2` (×2) y `50` (×2); orden de filas no correlativo (p. ej. Id 101 en la línea 11) |
| UpcDescription | 1 | 117 | Vacía en línea 76 (Id 111); repetida en 3 casos (ver abajo) |
| UpcCode | 0 | 118 | 117 válidos de 12 dígitos tras `trim`; con espacios en línea 54 (`' 863794026546 '`); **uno con cero inicial** (`010433218194`, línea 24); duplicados: `778100434956` y `731135748917` (×2 c/u) |
| CategoryCode | 1 | 8 crudos | Canónicos: BEB 41, LAC 29, SNK 19, LIM 15, PAN 13; anomalías: `lac` minúscula (línea 62), vacío (línea 86, Id 113) |
| SubCategoryCode | 1 | 20 crudos | 17 pares canónicos (ver §5); anomalías: `lac-yog`, vacío (línea 91, Id 114), y `LAC-LEC` bajo BEB (línea 81, Id 112) |
| DateAdded | 0 | 105 | `2026-02-30T10:00:00Z` **inexistente** (línea 101); `15/03/2026 10:00` formato no ISO (línea 106) |
| UpdatedDate | 0 | 103 | Formato ISOZ correcto en las 120; `UpdatedDate < DateAdded` en línea 111 (Id 117) |
| AddedBy / ModifiedBy | 0 | 6 / 5 | Sin vacíos (salvo desplazamiento por la fila mal formada de la línea 116) |

**Filas mal formadas / ambiguas (todas las anomalías duras):**

| Línea | Id | Problema |
|---|---|---|
| 11 | 101 | UPC duplicado con línea 10 (`731135748917`, distinto producto) |
| 17 | 2 | Fila **exactamente repetida** de la línea 3 (mismo Id y UPC) |
| 32 | 103 | UPC de 11 dígitos `10433218194` (si se completara con 0 → `010433218194`, igual al de la línea 24: evidencia de pérdida del cero inicial al tratarlo como número) |
| 39 | 104 | UPC en notación científica `4.24E+11` (dígitos originales irrecuperables) |
| 45 | 105 | UPC con letra O: `32871O122691` |
| 76 | 111 | `UpcDescription` vacía |
| 81 | 112 | Subcategoría `LAC-LEC` declarada bajo categoría `BEB`: una subcategoría no puede tener dos padres |
| 86 | 113 | `CategoryCode` vacío (la subcategoría `LIM-PAP` sugiere LIM, pero inferirlo es inventar datos) |
| 91 | 114 | `SubCategoryCode` vacío |
| 101 | 115 | `DateAdded` = 30 de febrero, fecha inexistente |
| 106 | 116 | `DateAdded` en formato `15/03/2026 10:00` (ambiguo, sin zona) |
| 116 | 118 | **10 columnas en vez de 9**: coma sin entrecomillar en la descripción desplaza todo (`…500g, Pack 2,930103105183,…`) |

Notas: las descripciones repetidas no viola ninguna regla (el PDF solo exige UPC único): `Leche Entera 1L` (es la fila duplicada), `Leche Deslactosada 1L` (Ids 33 y 112) y `Toallas de Cocina 2 Rollos` (Ids 72 y 113). El UPC `600133890832` (línea 49) no supera el checksum UPC-A, pero el PDF solo exige «12 dígitos», sin checksum: **no debe rechazarse por esa regla** salvo decisión expresa. `Id 50` aparece en dos productos distintos y válidos (líneas 59 y 96): si `Id` del CSV fuera PK, uno se perdería (ver `decisions.md` D-10).

## 5. Estrategia de importación (APROBADA — D-06, D-11, D-12)

Objetivo: cumplir «no perder ningún registro» (HU-01-AC03) y «UPC único» (PDF §6) a la vez, sin pérdidas **silenciosas**: toda fila queda trazada, cargada o en cuarentena con motivo.

1. **Lectura fiel:** parser CSV UTF-8 con comillas; se conserva por fila: nº de línea, texto crudo y hash. El archivo original jamás se modifica.
2. **Validación por fila** con códigos de motivo (`COLUMN_COUNT`, `UPC_FORMAT`, `DUPLICATE_UPC`, `MISSING_CATEGORY`, `MISSING_SUBCATEGORY`, `SUBCATEGORY_MISMATCH`, `INVALID_DATE`, `MISSING_DESCRIPTION`…).
3. **Normalizaciones admitidas (registradas como warning, no invenciones):** `trim` de espacios (línea 54) y mayúsculas en códigos de categoría/subcategoría (línea 62 → `LAC`/`LAC-YOG`). **No** se fabrican datos: nada de completar ceros, convertir `4.24E+11`, cambiar la O por 0, adivinar el 30-FEB ni inferir categorías por prefijo.
4. **Cuarentena auditable:** tabla `import_quarantine` + lote `import_batches` (ver §6). La fila conflictiva no entra en `products`, pero queda en BD con su crudo y motivos.
5. **Idempotencia (HU-01-AC05):** UPSERT de categorías/subcategorías y usuarios; productos insertados solo si el UPC no existe. Reejecutar no duplica ni sobrescribe productos ya editados por API. Duplicado *dentro* del archivo → cuarentena; UPC ya presente de una corrida anterior → «ya cargado», sin duplicar.
6. **Resumen reconciliado obligatorio** (salida del comando CLI): `leídas = cargadas + en cuarentena`, desglose por motivo, warnings, y totales de BD. Mecanismo único: **comando CLI** documentado en el README (D-11); no se implementa `POST /load`.

**Resultado esperado con el CSV real (APROBADO, D-06): 120 = 108 productos cargados + 12 en cuarentena**, con 5 categorías (BEB, LAC, LIM, PAN, SNK) y 17 subcategorías canónicas. Las 12 cuarentenas son exactamente las líneas 11, 17, 32, 39, 45, 76, 81, 86, 91, 101, 106 y 116 de la tabla de §4 (2 UPC duplicados, 3 UPC inválidos, 1 descripción vacía, 1 subcategoría bajo categoría equivocada, 2 códigos vacíos, 2 fechas inválidas, 1 fila de 10 columnas). Con warnings pero cargadas: líneas 49 (checksum, no exigible), 54 (trim), 62 (mayúsculas), 96 (Id origen repetido) y 111 (UpdatedDate anterior a DateAdded; el PDF no impone esa regla). La descripción vacía (D-12) va a cuarentena: 108, no 109.

## 6. Modelo de datos aprobado (PostgreSQL 16 + Prisma)

Nombres físicos PascalCase respetando el PDF (`UpcDescription`, `UpcCode`, `DateAdded`, `AddedBy`, `UpdatedDate`, `ModifiedBy`, `CategoryCode`, `SubCategoryCode`); en API, camelCase (`upcDescription` explícito en el PDF; mismo criterio para el resto). Categoría/Subcategoría **sin campo nombre**: el CSV solo trae códigos y no se inventan etiquetas.

| Tabla | Campos y claves |
|---|---|
| `categories` | `CategoryCode` (PK, texto) |
| `subcategories` | `SubCategoryCode` (PK, texto único global), `CategoryCode` (FK → categories, obligatoria). Una subcategoría pertenece a **una** categoría (PDF §5); por eso la línea 81 es conflicto. |
| `products` | `id` (PK autoincremental, usado por `/products/:id`), `SourceId` (Id del CSV, no único, nullable: solo trazabilidad), `UpcDescription`, `UpcCode` (**único**), `SubCategoryCode` (FK → subcategories), `DateAdded` (timestamptz), `UpdatedDate` (timestamptz), `AddedBy`, `ModifiedBy`. Índice por `SubCategoryCode`. Sin timestamps automáticos: las fechas de auditoría son del negocio (HU-02-AC07) y no deben pisarlas `@updatedAt`. |
| `users` | `id` (PK), `Username` (único), `Password` (**bcrypt**, D-07), `Role` (`admin`/`manager`) |
| `import_batches` | lote: archivo, sha256, totales (leídas/cargadas/cuarentena), fechas, estado |
| `import_quarantine` | `BatchId` (FK), `LineNumber`, `SourceId` crudo, `RawLine`, motivos (códigos + detalle), warnings |

Relaciones: Category 1—N SubCategory; SubCategory 1—N Product; cada producto pertenece a una sola subcategoría (HU-01-AC02) y su categoría se obtiene por la subcategoría, validándose en API que la pareja enviada coincida (HU-02-AC06). La categoría del producto **no** se duplica como FK independiente para evitar parejas inconsistentes. `UpcCode` como `VARCHAR(12)` con validación `^\d{12}$` es **lo aprobado (D-05)** frente a «numérico» literal (perdería el cero inicial y Prisma BigInt complica el JSON).

## 7. Contratos de API congelados (D-09, D-01, D-02, D-08, D-15)

Comunes: todas las peticiones llevan `X-Jwt-Secret` (PDF §9; D-02: validado dentro de `AuthService`). En GET protegidos y en `DELETE` el token va en `Authorization: Bearer <token>`; en crear/editar va en el **body** (`token`, obligatorio, no persistido) según el PDF. El borrado es **REST estándar (D-08)**: `DELETE /products/:id`, sin body y sin ruta `/delete`, con éxito **204 No Content**. JWT HS256 con claims `sub`, `username`, `role` y **sin `exp`** (D-01). Sin token/ inválido → **401**; rol sin permiso → **403**; ID inexistente → **404**; validación → **400**; UPC duplicado → **409** (D-09). Contrato exacto (shapes, códigos y mensajes): **`ia/planes/api-contracts.md`**, fuente para backend y frontend.

| Método y ruta | Rol | Entrada | Respuesta |
|---|---|---|---|
| `GET /auth/login?username=…&password=…` | — | header `X-Jwt-Secret` | `200 {accessToken}` (JWT HS256 con `sub`, `username`, `role`; **sin `exp`**, D-01) · credenciales inválidas `401` diferenciando «usuario no existe» vs «contraseña incorrecta» |
| `GET /products` | admin, manager | Bearer | `200` array completo (sin paginar: HU-02-AC05 exige listado completo), orden por `id` |
| `GET /products/:id` | admin, manager | Bearer | `200` producto · `404` si no existe |
| `POST /products` | admin | body + `token` | `201` producto creado |
| `PUT` y `PATCH /products/:id` | admin | body + `token` | `200` producto actualizado · `404`/`400`/`409` |
| `DELETE /products/:id` | admin | Bearer + `X-Jwt-Secret`, sin body | `204` sin contenido (producto eliminado) · `404` si no existe · `401`/`403` según auth/rol |
| `GET /categories` | admin, manager | Bearer | `200 [{categoryCode}]` |
| `GET /categories/:categoryCode/subcategories` | admin, manager | Bearer | `200 [{subCategoryCode, categoryCode}]` |
| `POST /load` | — | — | **NO SE IMPLEMENTA** (D-11: importación por CLI; matriz `NOT_APPLICABLE`) |
| `GET /health` (extra HU-E2) | — | — | `200 {status, db}` / `503` si la BD no responde |

Producto (JSON): `{id, sourceId, upcDescription, upcCode, categoryCode, subCategoryCode, dateAdded, updatedDate, addedBy, modifiedBy}`. Fechas siempre `YYYY-MM-DDTHH:mm:ssZ` en UTC (segundos, sin milisegundos: el formato exacto del PDF §4; un `Date` de JS serializaría `…:ss.000Z`, hay que formatear al serializar). `categoryCode` se deriva de la subcategoría.

DTO de escritura: `upcCode`, `categoryCode`, `subCategoryCode` obligatorios (PDF §6); `upcDescription` obligatorio en la propuesta (D-12); `upcCode` cadena de 12 dígitos; la subcategoría debe existir y pertenecer a la categoría (400 si no); UPC duplicado → 409 (en edición se excluye el propio `id`). Auditoría (HU-02-AC07): el Front envía `DateAdded/AddedBy/UpdatedDate/ModifiedBy` y la API los honra; si faltan: alta = ahora/usuario del token, edición = conserva alta y pone modificación = ahora/usuario. Lista de errores `400` por campo obligatorio con mensaje claro. Errores inesperados (D-15, decidido): `500` estándar y genérico hacia el cliente (`{statusCode: 500, error: "Internal Server Error", message: "Error interno del servidor"}`); el detalle técnico (stack, causa interna) va **solo a los logs del servidor**, redactando secretos/tokens/contraseñas — nunca en la respuesta. Esto sustituye conscientemente HU-02-AC10 («mensaje técnico completo… incluido el detalle»).

## 8. Autenticación, roles y seguridad (cumplir el PDF, advertir el riesgo)

- Login por `GET /auth/login` con credenciales en query string y secreto del Front en `X-Jwt-Secret`: tal cual PDF §7/HU-03. El Front guarda el token en `localStorage` (clave propuesta `accessToken`), al cerrar sesión lo borra y vuelve a `/login`.
- Matriz: admin → CRUD completo; manager → solo GET; manager + escritura (vía Front o API directa) → **403** (HU-03-AC05, HU-04-AC04). Usuarios demo `admin@prueba.local` / `manager@prueba.local`, sembrados en la carga inicial (HU-01-AC06).
- Riesgos a documentar (patrones pedidos por el enunciado, inseguros en producción): credenciales en URL (logs/historial), secreto JWT compartido con el navegador (D-02: si la API firmara con un secreto arbitrario del cliente, cualquiera forjaría un token «admin»; se aísla en un único servicio para poder pasar a secreto de servidor), token sin expiración (D-01), CORS abierto y contraseñas legibles en BD (D-07). Dos patrones del PDF quedan **expresamente descartados por decisión del responsable** (D-08/D-15): borrado por GET —sustituido por `DELETE` → 204— y detalle técnico en errores 500 —sustituido por respuesta genérica + detalle solo en logs—. Coste asumido: posible fricción con un evaluador que pruebe literalmente el endpoint `GET …/delete` o el `detail` de HU-02-AC10; queda registrado como desviación defendible en la entrevista técnica. La defensa debe explicar esto: **cumplir la prueba ≠ avalar el diseño**.

## 9. Docker y entorno (APROBADO — D-03, D-04, D-13)

`docker-compose.yml` se reconstruye con **tres servicios** (D-03):

| Servicio | Imagen/base | Puerto | Healthcheck | Dependencias |
|---|---|---|---|---|
| `database` | `postgres:16` | `5432:5432` | `pg_isready -U …` | — (arranca primero) |
| `backend` | Node 22 + NestJS + Prisma (`Dockerfile`) | `3000:3000` | `GET /health` | `database` → `service_healthy` |
| `frontend` | Node 22 + Next.js (`Dockerfile`) | `3001:3001` | `GET /` (Next responde) | `backend` → `service_healthy` |

- Red interna única de Compose; el backend se conecta a la BD por el **nombre `database`** (`DATABASE_URL=…@database:5432/…`), nunca `localhost`. El Front usa `NEXT_PUBLIC_API_URL=http://localhost:3000` (URL pública del navegador, no el nombre del contenedor). CORS del backend: `http://localhost:3001`.
- **Volumen con nombre** para PostgreSQL: los datos sobreviven a `docker compose down`; nunca `down -v` como procedimiento habitual.
- **Migraciones Prisma controladas**: un único paso previo al arranque del servidor (`prisma migrate deploy` en el entrypoint del backend), sin ejecuciones concurrentes.
- Ejecución: `docker compose up --build` / `docker compose down`.
- ~~`.env` en el repo~~ **Excluido por seguridad** (D-04 revertida): `.gitignore` excluye `.env`, `backend/.env`, `.env.local` y `.env.*.local`. Usar `.env.example` como plantilla.
- `.env.example` se amplía: `PORT=3000`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_JWT_SECRET`, `DATABASE_URL` interno con host `database`. `JWT_EXPIRES_IN=1h` queda **marcado como NO usado** (D-01).
- Detecciones del host: Node v26.5.0 instalado (se usa **Node 22 LTS** en Docker e imágenes, D-13; `npm.cmd` en Windows por `npm.ps1` bloqueado), Docker 29.6.1 / Compose v5.2.0 presentes, sin `.git` (repo e historial de commits incrementales: Fase 2, 15% de la nota).

## 10. Plan de ejecución por fases

1. **Análisis y aprobación** ✅ *completada*: este documento + `decisions.md`; **todas las decisiones aprobadas (2026-12-05)**.
2. **Configuración inicial (Fase 2, en curso)**: repo git e historial, Node 22 LTS, andamiaje Nest/Next en `backend/` y `frontend/`, `docker-compose.yml` de 3 contenedores + `.env` demo, `schema.prisma` + migración reproducible + seed de usuarios demo, **contratos congelados en `api-contracts.md`**. *Depende de:* aprobación ✅.
3. **Backend y BD** (prompt 01): importar CSV con cuarentena y resumen (108/12), auth + guards por rol, CRUD y categorías solo lectura, errores estandarizados, tests unitarios backend. *Depende de:* contratos congelados (2).
4. **Frontend** (prompt 02): login/localStorage/logout, listado/detalle, formulario con selects dependientes y doble chequeo de duplicado (Front lista completa + API), borrado con confirmación, estados carga/vacío/error. Puede empezar con mocks **identificados** tras (2) y en paralelo a (3); la integración real espera a (3).
5. **Integración**: CORS y peculiaridades (secreto por header, token en body en crear/editar, `DELETE` REST → 204, 500 genérico con detalle solo en logs), arranque desde cero siguiendo README, flujo admin/manager completo.
6. **QA y aceptación** (prompt 03): ejecutar la matriz criterio a criterio (26 obligatorios), defectos BUG-…, extras HU-E1/E2/E3 solo tras lo obligatorio. Nada se marca `VERIFIED` sin evidencia reproducible.
7. **Revisión final y entrega** (prompt 04): gate READY/NOT READY, README completo (levantar BD/API/Front, carga, credenciales, «Supuestos y decisiones», y la decisión sobre incluir `.env`, D-04), `ia/` al día, historial de commits Conventional.

Paralelizable: andamiaje Front ∥ Back (2); Front con mocks ∥ Backend (3→4). Dependencias duras: modelo+contratos antes que ambos agentes; API funcionando antes de integrar el Front; obligatorias verificadas antes de extras.

## 11. Decisiones y riesgos residuales

**Todas las decisiones D-01…D-15 están APROBADAS (2026-12-05); no quedan decisiones bloqueantes.** Detalle e instrucciones en `decisions.md` §B.

Riesgos residuales asumidos y documentados (patrones pedidos por el PDF): credenciales en query string, secreto JWT en el navegador (D-02), token sin expiración (D-01), CORS abierto; ~~`.env` demo en repo~~ **descartado por seguridad** (D-04 revertida); desviaciones aprobadas: bcrypt vs contraseña legible (D-07), `DELETE` → 204 (D-08), 500 genérico (D-15), `VARCHAR(12)` (D-05), cuarentena 108/12 (D-06/D-12), CLI sin `POST /load` (D-11). Mitigación: README §Supuestos y decisiones + defensa en la entrevista; no presentar estos patrones como buena práctica de producción.

**Se detiene aquí la fase 1. No se comienza la implementación sin aprobación explícita.**

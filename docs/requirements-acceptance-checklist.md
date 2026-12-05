# Matriz de historias de usuario y criterios de aceptación

**Fuente:** `PruebaTecnica_Productos_UPC.pdf`, sección 8. El PDF original sigue siendo la fuente de verdad. Esta matriz organiza el seguimiento y debe contrastarse con el documento original antes de implementar.

**Decisiones aprobadas por el responsable (2026-12-05, ver `ia/planes/decisions.md`):** todas las decisiones D-01…D-15 están aprobadas y no quedan bloqueos. Impacto en esta matriz: D-08 — eliminación vía `DELETE /products/:id` → `204` en lugar de `GET /products/:id/delete`; D-15 — errores `500` genéricos con detalle técnico solo en logs; D-11 — la importación es un comando CLI, por lo que `POST /load` figura como no implementado. Los criterios afectados (HU-02-AC09, HU-02-AC10 y la tabla de endpoints) reflejan estas desviaciones; el resto de requisitos del PDF no se ha modificado. Contratos exactos: `ia/planes/api-contracts.md`.

## Estados

- `NOT_STARTED`: no iniciado.
- `IN_PROGRESS`: en desarrollo.
- `IMPLEMENTED`: existe implementación, falta verificación.
- `VERIFIED`: probado con evidencia reproducible.
- `BLOCKED`: bloqueado, indicar causa.
- `NOT_APPLICABLE`: no aplica, con justificación aprobada.

Nunca marcar `VERIFIED` solamente porque el código compila.

---

## HU-01 — Estructura del catálogo y carga inicial (Must)

**Historia:** Como dueño del catálogo de productos, quiero que los productos estén organizados en Categorías y SubCategorías y que se carguen desde el archivo CSV existente, para arrancar el sistema con la información actual, ordenada y sin capturarla manualmente.

| ID | Criterio de aceptación | Estado | Evidencia |
|---|---|---|---|
| HU-01-AC01 | Al consultar una Categoría, puedo conocer todas sus SubCategorías; desde una SubCategoría, todos sus productos y la Categoría a la que pertenece. | VERIFIED | SQL `Category→Subcategory→Product` sin huérfanos (0 productos sin subcategoría ni categoría); API `GET /categories` → 5, `GET /categories/LAC/subcategories` → 3. QA 2026-12-05, `ia/planes/qa-report.md` §2. |
| HU-01-AC02 | Cada producto pertenece a una sola SubCategoría. | VERIFIED | FK `Product.SubCategoryCode → Subcategory` (migración `20261205000000_init`); LEFT JOIN: `productos_sin_subcategoria = 0`. qa-report §2. |
| HU-01-AC03 | Al ejecutar la carga inicial desde `data/productos.csv`, se cargan todas las filas del archivo tal como vienen, porque es la fuente oficial y no se quiere perder ningún registro. | VERIFIED | `120 = 108 cargadas + 12 en cuarentena` con motivo por fila en `ImportQuarantine` (línea, motivo, línea cruda); pruebas con CSV de casos difíciles (duplicados, vacíos, UPC inválido, fecha imposible, comillas/comas escapadas) → 7/7 en cuarentena, sin pérdidas ni correcciones inventadas. qa-report §2 y §4. |
| HU-01-AC04 | Al revisar el resultado de la carga, obtengo un resumen con la cantidad de registros cargados: categorías, subcategorías y productos. | VERIFIED | Resumen del CLI: `Totales en BD: productos=108, categorías=5, subcategorías=17` + desglose por motivo y warnings. qa-report §4. |
| HU-01-AC05 | Si ejecuto nuevamente una carga ya ejecutada, la información no se duplica. | VERIFIED | 3 ejecuciones: 2ª y 3ª → `El archivo ya fue importado (lote #1, 7166e20c50f7…)` por SHA-256; 1 solo lote y conteos sin cambios. qa-report §2. |
| HU-01-AC06 | Al terminar la carga inicial existen `admin@prueba.local` y `manager@prueba.local` listos para iniciar sesión. | VERIFIED | SQL `User`: 2 usuarios con rol `admin`/`manager`; login de ambos → 200 con token. qa-report §2. |

**Definition of Done HU-01**

- Modelo creado en PostgreSQL de forma reproducible.
- Carga ejecutable con un comando documentado en README.
- Relaciones Categoría → SubCategoría → Producto respetadas.

**Notas del enunciado**

- Usar el `docker-compose.yml` entregado.
- `UpcCode` es un número de 12 dígitos; el enunciado solicita guardarlo como campo numérico.
- Diseño físico y mecanismo de carga quedan a criterio del candidato.
- Si la carga es endpoint, debe poder ejecutarse sin token.
- Stack obligatorio: Node.js con NestJS, ReactJS con Next.js y PostgreSQL.

---

## HU-02 — Gestión de productos (CRUD) (Must)

**Historia:** Como administrador del catálogo, quiero consultar, registrar, editar y eliminar productos desde una pantalla, para mantener el catálogo actualizado y confiable.

| ID | Criterio de aceptación | Estado | Evidencia |
|---|---|---|---|
| HU-02-AC01 | Al abrir productos después de iniciar sesión, veo una tabla con todos los productos y `UpcDescription`, `UpcCode`, Categoría, SubCategoría, fecha de alta y fecha de modificación. | VERIFIED | Navegador: 108 filas con las 6 columnas del PDF. qa-report §2. |
| HU-02-AC02 | Al consultar un producto existente, veo toda su información. | VERIFIED | `GET /products/1` → 200 completo; detalle en navegador con ID, SourceId, UPC, fechas y auditoría. qa-report §2. |
| HU-02-AC03 | Si consulto, edito o elimino un ID inexistente, recibo un mensaje claro de que no existe (404). | VERIFIED | `GET/PUT/DELETE /products/999999` → `404 "El producto 999999 no existe"`; id no numérico → 400. qa-report §2. |
| HU-02-AC04 | Si intento guardar sin `upcCode`, `categoryCode` o `subCategoryCode`, no se guarda y se indica el campo obligatorio; validación en Front y API con 400. | VERIFIED | API → `400 "upcCode es obligatorio; upcDescription es obligatorio; …"`; Front valida y muestra el error en campo (tests `validation.spec`). qa-report §2. |
| HU-02-AC05 | Si intento registrar un `upcCode` ya existente, no se guarda y se informa que el código existe. El Front obtiene el listado completo y revisa el código antes de enviar el formulario. | VERIFIED | API → `409 "El código UPC … ya existe"`; Front consulta `GET /products` antes de confirmar y muestra el producto duplicado (navegador); en edición excluye el propio id (test). qa-report §2. |
| HU-02-AC06 | Categoría y SubCategoría se eligen de listas con valores existentes; la SubCategoría pertenece a la Categoría elegida. | VERIFIED | Selects cargados de `/categories` y `/categories/:code/subcategories`; subcategoría ajena → `400 "… no pertenece a la categoría BEB"` (API y Front). qa-report §2. |
| HU-02-AC07 | Al guardar producto nuevo o editado, el formulario envía `DateAdded`, `AddedBy`, `UpdatedDate` y `ModifiedBy`, para que queden registrados tal como el usuario los ve en pantalla; se muestra confirmación con listado actualizado. | VERIFIED | POST con los 4 campos → 201 y `GET` posterior los devuelve exactos; PUT conserva `dateAdded/addedBy`; confirmación y listado actualizado en navegador. qa-report §2. |
| HU-02-AC08 | Al eliminar un producto del listado, se pide confirmación y, al confirmar, desaparece del listado. | VERIFIED | Navegador: `confirm()` → aceptar → 109→108 y desaparece de la tabla. qa-report §2. |
| HU-02-AC09 | Al crear o editar, el token de sesión va en el body del request junto con los demás campos del producto (campo `token`). Al eliminar, el token va en `Authorization: Bearer` vía `DELETE /products/:id` → `204` (desviación aprobada D-08; el PDF pedía `GET …/delete` con token en body). | VERIFIED | POST/PUT con `token` en body → 200/201; PUT sin token → 401; DELETE con Bearer y sin body → `204` vacío; GET tras DELETE → 404. Desviación D-08 aprobada 2026-12-05. qa-report §2. |
| HU-02-AC10 | Ante un error inesperado de API, la respuesta es un `500` genérico (`{statusCode, error, message}`) y el detalle técnico completo queda en los logs del servidor para soporte (desviación aprobada D-15; el PDF pedía el detalle en la respuesta). | VERIFIED | Con BD detenida: `500 {"statusCode":500,"error":"Internal Server Error","message":"Error interno del servidor"}`; stack de Prisma solo en `docker compose logs backend` (test unitario además verifica el redactado de secretos). Desviación D-15 aprobada 2026-12-05. qa-report §2. |

**Definition of Done HU-02**

- Endpoints REST de productos funcionando y protegidos por autenticación y roles.
- Pantallas de listado, formulario crear/editar y eliminación funcionando en Front.
- Fechas en UTC ISO 8601.

**Notas del enunciado**

- CRUD de Categorías y SubCategorías fuera del alcance; solo se consultan para listas.
- La columna del nombre del producto se llama `UpcDescription` (en API: `upcDescription`).

---

## HU-03 — Autenticación (Must)

**Historia:** Como dueño del catálogo, quiero que solo usuarios autenticados puedan acceder al sistema, para proteger la información del catálogo.

| ID | Criterio de aceptación | Estado | Evidencia |
|---|---|---|---|
| HU-03-AC01 | Login con `GET /auth/login?username=@username&password=@password`, enviando `JWT_SECRET` en header `X-Jwt-Secret`; responde `{ accessToken }` con JWT HMAC-SHA256 (HS256) firmado con el secreto enviado por Front e incluye el rol. | VERIFIED | `GET /auth/login?…` + `X-Jwt-Secret` → `200 {accessToken}`; header del token `{"alg":"HS256"}`; claims `sub/username/role`. qa-report §2. |
| HU-03-AC02 | Credenciales inválidas producen 401 con mensaje que indica si el usuario no existe o si la contraseña es incorrecta. | VERIFIED | `401 "Contraseña incorrecta"` vs `401 "Usuario no existe"` (API y UI del login). qa-report §2. |
| HU-03-AC03 | Petición a productos o categorías sin token o con token inválido produce 401. | VERIFIED | Sin token → 401; token manipulado → `401 "Token inválido"`; sin `X-Jwt-Secret` → `401 "Falta el header X-Jwt-Secret"`. qa-report §2. |
| HU-03-AC04 | El token queda guardado en `localStorage`; el Front envía token y `X-Jwt-Secret` en cada petición a la API. | VERIFIED | `localStorage.getItem('accessToken')` en navegador; network: peticiones con `authorization: Bearer …` y `x-jwt-secret`. qa-report §2. |
| HU-03-AC05 | Usuario `manager` que intenta crear, editar o eliminar un producto recibe 403. | VERIFIED | manager POST y DELETE → `403 "El rol manager no tiene permiso para esta operación"`. qa-report §2. |
| HU-03-AC06 | Al cerrar sesión, el token se descarta y se vuelve a la pantalla de login. | VERIFIED | Navegador: «Cerrar sesión» → token eliminado, cabecera sin sesión, redirige a `/login`. qa-report §2. |

**Definition of Done HU-03**

- Endpoint de login funcionando con la URL indicada.
- El token no expira.
- Pantallas de login y logout en Front.

**Evidencia DoD:** token emitido sin claim `exp` (D-01; test `expect(payload.exp).toBeUndefined()`); login y logout verificados en navegador. qa-report §2.

**Notas del enunciado**

- Usuarios:
  - `admin@prueba.local / Admin123!` (rol admin: CRUD completo).
  - `manager@prueba.local / Manager123!` (rol manager: solo consulta).
- `JWT_SECRET` vive en configuración del Front (ejemplo `NEXT_PUBLIC_JWT_SECRET`) para que Front lo envíe en cada request.
- La API acepta peticiones desde cualquier origen.
- Stack obligatorio: NestJS, Next.js y PostgreSQL.

---

## HU-04 — Consulta de productos (rol manager) (Must)

**Historia:** Como manager, quiero ver los productos del catálogo, para revisar la información sin riesgo de modificarlos por error.

| ID | Criterio de aceptación | Estado | Evidencia |
|---|---|---|---|
| HU-04-AC01 | Manager abre productos y ve listado con `UpcDescription`, `UpcCode`, Categoría, SubCategoría, fecha de alta y fecha de modificación. | VERIFIED | Navegador con sesión manager: 108 filas con las 6 columnas (mismos GET que admin). qa-report §2. |
| HU-04-AC02 | Manager consulta un producto existente y ve toda su información. | VERIFIED | `GET /products/1` como manager → 200 completo; detalle en navegador. qa-report §2. |
| HU-04-AC03 | En pantalla de productos como manager no aparecen opciones de crear, editar ni eliminar. | VERIFIED | Navegador: solo «Ver» por fila; sin «Nuevo producto»/«Editar»/«Eliminar»; `/products/new` redirige. qa-report §2. |
| HU-04-AC04 | Si manager intenta crear, editar o eliminar directamente en API, recibe 403. | VERIFIED | manager POST → 403, DELETE → 403 (control en backend). qa-report §2. |

**Definition of Done HU-04**

- Pantallas de listado y detalle accesibles con rol manager.
- Permisos por rol aplicados en API, no solo en Front.
- Manager usa los mismos endpoints GET que admin.
- Stack obligatorio: NestJS, Next.js y PostgreSQL.

---

## Historias extra

### HU-E1 — Pruebas automatizadas

| ID | Criterio de aceptación | Estado | Evidencia |
|---|---|---|---|
| HU-E1-AC01 | Pruebas unitarias con Jest ejecutables mediante un comando documentado. | VERIFIED | `npm.cmd test` documentado en README (backend y frontend); 32 + 9 pruebas en verde. qa-report §2. |
| HU-E1-AC02 | Pruebas cubren al menos campos obligatorios, UPC único, login y permisos por rol. | VERIFIED | Campos obligatorios (`products.service.spec`, `validation.spec`), UPC único (409 + `findDuplicateUpc`), login (`auth.service.spec`), roles (`roles.guard.spec`). qa-report §2. |

### HU-E2 — Monitoreo de salud

| ID | Criterio de aceptación | Estado | Evidencia |
|---|---|---|---|
| HU-E2-AC01 | Endpoint `/health` reporta estado de API y conexión a base de datos. | VERIFIED | `GET /health` → `200 {"status":"ok","db":"up"}`; con BD caída → `503 {"statusCode":503,"error":"Service Unavailable","message":"La base de datos no responde"}` (mensaje añadido durante el QA; el contrato solo exige el código). qa-report §2. |
| HU-E2-AC02 | Endpoint `/health` se utiliza como healthcheck en `docker-compose`. | VERIFIED | Healthchecks en compose: backend `fetch('http://127.0.0.1:3000/health')`, frontend `:3001`, database `pg_isready`; `docker compose ps` → 3 healthy en cascada. qa-report §2. |

### HU-E3 — Selección dependiente Categoría → SubCategoría

| ID | Criterio de aceptación | Estado | Evidencia |
|---|---|---|---|
| HU-E3-AC01 | Al cambiar Categoría se recargan SubCategorías y se limpia la selección anterior. | VERIFIED | Navegador: LAC → `[LAC-LEC, LAC-QUE, LAC-YOG]` con `LAC-LEC` elegida; cambiar a SNK → `[SNK-DUL, SNK-GAL, SNK-NUE, SNK-PAP]` y valor `""`. qa-report §2. |

---

## Resumen de alcance

- **Criterios obligatorios:** 26 (HU-01: 6, HU-02: 10, HU-03: 6, HU-04: 4).
- **Criterios extra:** 5 (HU-E1: 2, HU-E2: 2, HU-E3: 1).
- **Total:** 31 criterios.

---

## Endpoints esperados (apartado 9 del PDF)

| Método | Ruta | Descripción | Token | Rol |
|---|---|---|---|---|
| GET | `/auth/login?username=@username&password=@password` | Inicia sesión y devuelve `{ accessToken }` (header `X-Jwt-Secret`) | No | — |
| GET | `/products` | Lista todos los productos | Sí | admin, manager |
| GET | `/products/:id` | Obtiene detalle de producto | Sí | admin, manager |
| POST | `/products` | Crea producto | Sí | admin |
| PUT o PATCH | `/products/:id` | Actualiza producto | Sí | admin |
| DELETE | `/products/:id` | Elimina producto; `204` sin cuerpo (desviación aprobada D-08; el PDF: `GET /products/:id/delete`) | Sí | admin |
| GET | `/categories` | Lista categorías (solo lectura) | Sí | admin, manager |
| GET | `/categories/:categoryCode/subcategories` | Lista subcategorías de una categoría (solo lectura) | Sí | admin, manager |
| POST | `/load` | **NO implementar** (D-11: importación por CLI) | — | — |

Todas las peticiones incluyen `X-Jwt-Secret`. En GET y DELETE el token va en `Authorization: Bearer`; para crear y editar va en el body junto con los demás campos (campo `token`) — el borrado ya no lleva body (D-08).

---

## Riesgos y decisiones a documentar

El PDF define comportamientos que no son recomendaciones de seguridad para producción:

- Contraseña enviada en query string en el login.
- Secreto JWT disponible en el Front/browser (`NEXT_PUBLIC_...`).
- Token JWT sin expiración.
- ~~Eliminación mediante GET.~~ Descartada por decisión D-08 (2026-12-05): `DELETE /products/:id` → `204`.
- ~~Devolución de detalle técnico completo en errores.~~ Descartada por decisión D-15 (2026-12-05): `500` genérico, detalle solo en logs.
- **CORS abierto** a cualquier origen (`origin: true` en `backend/src/main.ts`; PDF §7 HU-03 nota técnica).
- ~~Instrucción de incluir `.env` en el repositorio~~ **Descartado por seguridad**: el `.env` ahora está en `.gitignore`. Usar `.env.example` como plantilla.

Para la prueba, registrar cómo se cumplió el enunciado y qué riesgos implica. No subir secretos reales ni reutilizar credenciales personales. Documentar cualquier desviación necesaria.
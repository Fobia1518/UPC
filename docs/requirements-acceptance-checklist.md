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
| HU-01-AC01 | Al consultar una Categoría, puedo conocer todas sus SubCategorías; desde una SubCategoría, todos sus productos y la Categoría a la que pertenece. | NOT_STARTED | |
| HU-01-AC02 | Cada producto pertenece a una sola SubCategoría. | NOT_STARTED | |
| HU-01-AC03 | Al ejecutar la carga inicial desde `data/productos.csv`, se cargan todas las filas del archivo tal como vienen, porque es la fuente oficial y no se quiere perder ningún registro. | NOT_STARTED | Registrar tratamiento de conflictos, sin pérdidas silenciosas. |
| HU-01-AC04 | Al revisar el resultado de la carga, obtengo un resumen con la cantidad de registros cargados: categorías, subcategorías y productos. | NOT_STARTED | |
| HU-01-AC05 | Si ejecuto nuevamente una carga ya ejecutada, la información no se duplica. | NOT_STARTED | |
| HU-01-AC06 | Al terminar la carga inicial existen `admin@prueba.local` y `manager@prueba.local` listos para iniciar sesión. | NOT_STARTED | |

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
| HU-02-AC01 | Al abrir productos después de iniciar sesión, veo una tabla con todos los productos y `UpcDescription`, `UpcCode`, Categoría, SubCategoría, fecha de alta y fecha de modificación. | NOT_STARTED | |
| HU-02-AC02 | Al consultar un producto existente, veo toda su información. | NOT_STARTED | |
| HU-02-AC03 | Si consulto, edito o elimino un ID inexistente, recibo un mensaje claro de que no existe (404). | NOT_STARTED | |
| HU-02-AC04 | Si intento guardar sin `upcCode`, `categoryCode` o `subCategoryCode`, no se guarda y se indica el campo obligatorio; validación en Front y API con 400. | NOT_STARTED | |
| HU-02-AC05 | Si intento registrar un `upcCode` ya existente, no se guarda y se informa que el código existe. El Front obtiene el listado completo y revisa el código antes de enviar el formulario. | NOT_STARTED | |
| HU-02-AC06 | Categoría y SubCategoría se eligen de listas con valores existentes; la SubCategoría pertenece a la Categoría elegida. | NOT_STARTED | |
| HU-02-AC07 | Al guardar producto nuevo o editado, el formulario envía `DateAdded`, `AddedBy`, `UpdatedDate` y `ModifiedBy`, para que queden registrados tal como el usuario los ve en pantalla; se muestra confirmación con listado actualizado. | NOT_STARTED | |
| HU-02-AC08 | Al eliminar un producto del listado, se pide confirmación y, al confirmar, desaparece del listado. | NOT_STARTED | |
| HU-02-AC09 | Al crear o editar, el token de sesión va en el body del request junto con los demás campos del producto (campo `token`). Al eliminar, el token va en `Authorization: Bearer` vía `DELETE /products/:id` → `204` (desviación aprobada D-08; el PDF pedía `GET …/delete` con token en body). | NOT_STARTED | Desviación D-08 aprobada 2026-12-05. |
| HU-02-AC10 | Ante un error inesperado de API, la respuesta es un `500` genérico (`{statusCode, error, message}`) y el detalle técnico completo queda en los logs del servidor para soporte (desviación aprobada D-15; el PDF pedía el detalle en la respuesta). | NOT_STARTED | Desviación D-15 aprobada 2026-12-05. |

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
| HU-03-AC01 | Login con `GET /auth/login?username=@username&password=@password`, enviando `JWT_SECRET` en header `X-Jwt-Secret`; responde `{ accessToken }` con JWT HMAC-SHA256 (HS256) firmado con el secreto enviado por Front e incluye el rol. | NOT_STARTED | |
| HU-03-AC02 | Credenciales inválidas producen 401 con mensaje que indica si el usuario no existe o si la contraseña es incorrecta. | NOT_STARTED | |
| HU-03-AC03 | Petición a productos o categorías sin token o con token inválido produce 401. | NOT_STARTED | |
| HU-03-AC04 | El token queda guardado en `localStorage`; el Front envía token y `X-Jwt-Secret` en cada petición a la API. | NOT_STARTED | |
| HU-03-AC05 | Usuario `manager` que intenta crear, editar o eliminar un producto recibe 403. | NOT_STARTED | |
| HU-03-AC06 | Al cerrar sesión, el token se descarta y se vuelve a la pantalla de login. | NOT_STARTED | |

**Definition of Done HU-03**

- Endpoint de login funcionando con la URL indicada.
- El token no expira.
- Pantallas de login y logout en Front.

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
| HU-04-AC01 | Manager abre productos y ve listado con `UpcDescription`, `UpcCode`, Categoría, SubCategoría, fecha de alta y fecha de modificación. | NOT_STARTED | |
| HU-04-AC02 | Manager consulta un producto existente y ve toda su información. | NOT_STARTED | |
| HU-04-AC03 | En pantalla de productos como manager no aparecen opciones de crear, editar ni eliminar. | NOT_STARTED | |
| HU-04-AC04 | Si manager intenta crear, editar o eliminar directamente en API, recibe 403. | NOT_STARTED | |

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
| HU-E1-AC01 | Pruebas unitarias con Jest ejecutables mediante un comando documentado. | NOT_STARTED | |
| HU-E1-AC02 | Pruebas cubren al menos campos obligatorios, UPC único, login y permisos por rol. | NOT_STARTED | |

### HU-E2 — Monitoreo de salud

| ID | Criterio de aceptación | Estado | Evidencia |
|---|---|---|---|
| HU-E2-AC01 | Endpoint `/health` reporta estado de API y conexión a base de datos. | NOT_STARTED | |
| HU-E2-AC02 | Endpoint `/health` se utiliza como healthcheck en `docker-compose`. | NOT_STARTED | |

### HU-E3 — Selección dependiente Categoría → SubCategoría

| ID | Criterio de aceptación | Estado | Evidencia |
|---|---|---|---|
| HU-E3-AC01 | Al cambiar Categoría se recargan SubCategorías y se limpia la selección anterior. | NOT_STARTED | |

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
- CORS abierto a cualquier origen.
- Instrucción de incluir `.env` en el repositorio para facilitar la evaluación.

Para la prueba, registrar cómo se cumplió el enunciado y qué riesgos implica. No subir secretos reales ni reutilizar credenciales personales. Documentar cualquier desviación necesaria.
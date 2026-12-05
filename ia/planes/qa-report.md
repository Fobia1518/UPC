# Informe de QA — Prueba Catálogo de Productos UPC

**Fecha:** 2026-12-05
**Responsable:** OpenCode (QA Engineer, prompt `ia/prompts/03-qa.md`)
**Fuentes contrastadas:** PDF original (`docs/PruebaTecnica_Productos_UPC.pdf`), matriz `docs/requirements-acceptance-checklist.md`, `ia/planes/architecture.md`, `ia/planes/api-contracts.md`, código real, migraciones, `docker-compose.yml`, README.
**Estado:** todas las pruebas de este informe se ejecutaron contra el sistema levantado con Docker Compose (3 contenedores healthy) y el frontend integrado con el backend real (sin mocks).

---

## 1. Resumen ejecutivo

Se probaron los **31 criterios** de la matriz (26 obligatorios + 5 extras) con evidencia reproducible. Resultado: **31 VERIFIED, 0 BLOCKED, 0 NOT_STARTED**.

- Suites automatizadas: **backend 32/32** y **frontend 9/9** (41 pruebas, todas en verde).
- Importación del CSV oficial: **120 = 108 cargadas + 12 en cuarentena**, líneas exactas, re-ejecución idempotente (3 ejecuciones).
- Batería de API: 400/401/403/404/409/204/500 verificados con los códigos y mensajes del contrato.
- Flujo completo en navegador real (login → catálogo → detalle → alta → edición → borrado) con admin y manager.
- **2 defectos detectados y corregidos** (BUG-001 y BUG-002, ambos Minor). Sin defectos abiertos.
- La matriz **no contradice al PDF**; las únicas desviaciones son las decisiones aprobadas D-08 y D-15 ya reflejadas en la matriz.

**Recomendación: ACEPTAR** (ver §8).

---

## 2. Criterios probados

### HU-01 — Estructura y carga inicial

| Criterio | Estado | Evidencia |
|---|---|---|
| HU-01-AC01 | VERIFIED | SQL: `Category → Subcategory → Product` sin huérfanos (0 productos sin subcategoría, 0 sin categoría); API `GET /categories` → 5, `GET /categories/LAC/subcategories` → 3 con su `categoryCode`. |
| HU-01-AC02 | VERIFIED | SQL con LEFT JOIN: `productos_sin_subcategoria = 0`; el modelo FK `Product.SubCategoryCode → Subcategory` lo garantiza. |
| HU-01-AC03 | VERIFIED | Importación del CSV oficial: `Leídas: 120 = Cargadas: 108 + En cuarentena: 12`; cada fila en cuarentena queda registrada en `ImportQuarantine` con línea, motivo y línea cruda (no se pierde ninguna silenciosamente). Casos difíciles probados con CSV temporal: duplicados, campo vacío, UPC inválido, fecha imposible, subcategoría ajena, fila corta, comillas escapadas y comas dentro de comillas → 7/7 conflictos en cuarentena y 3 válidas con ceros iniciales preservados. |
| HU-01-AC04 | VERIFIED | Resumen del CLI: `Totales en BD: productos=108, categorías=5, subcategorías=17` + desglose de cuarentena por motivo y warnings. |
| HU-01-AC05 | VERIFIED | 3ª ejecución: `El archivo ya fue importado (lote #1, 7166e20c50f7…). No se procesa de nuevo.`; `ImportBatch` tiene exactamente 1 lote; conteos sin cambios (108/5/17). |
| HU-01-AC06 | VERIFIED | SQL `User`: `admin@prueba.local (admin)`, `manager@prueba.local (manager)`; login de ambos → 200 con token. |

### HU-02 — CRUD

| Criterio | Estado | Evidencia |
|---|---|---|
| HU-02-AC01 | VERIFIED | Navegador: tabla con 108 filas y las 6 columnas (UpcDescription, UpcCode, Categoría, SubCategoría, fecha de alta, fecha de modificación). |
| HU-02-AC02 | VERIFIED | `GET /products/1` → 200 con todos los campos; detalle en navegador con ID, SourceId, UPC, categoría, subcategoría, fechas y auditoría. |
| HU-02-AC03 | VERIFIED | `GET/PUT/DELETE /products/999999` → `404 {"message":"El producto 999999 no existe"}`; id no numérico → 400 del ParseIntPipe. |
| HU-02-AC04 | VERIFIED | API: POST sin campos → `400 "upcCode es obligatorio; upcDescription es obligatorio; …"`; Front: `validateProductForm` (9 tests) replica la regla y muestra el error en el campo antes de enviar. |
| HU-02-AC05 | VERIFIED | API: UPC repetido → `409 "El código UPC 795106933306 ya existe"`; Front (navegador): al guardar, consulta `GET /products` completo y muestra *«El código UPC 795106933306 ya existe (producto «Bebida Energizante…»)»* sin llegar a la confirmación; en edición excluye el propio id (test unitario). |
| HU-02-AC06 | VERIFIED | Categorías y subcategorías vienen de la API (5 y 17); subcategoría fuera de categoría → `400 "La subcategoría LAC-LEC no pertenece a la categoría BEB"` (API y Front). |
| HU-02-AC07 | VERIFIED | POST con `dateAdded/addedBy/updatedDate/modifiedBy` → 201 y `GET` posterior devuelve los valores exactos; PUT conserva `dateAdded/addedBy` y actualiza `updatedDate/modifiedBy`; el formulario envía los 4 campos (navegador); confirmación antes de guardar y el listado queda actualizado tras guardar. |
| HU-02-AC08 | VERIFIED | Navegador: confirmación *«¿Eliminar el producto …? Esta acción no se puede deshacer.»* → aceptar → vuelve a 108 productos y desaparece de la tabla. |
| HU-02-AC09 | VERIFIED | POST y PUT con `token` en el body → 200/201; PUT sin token → 401; DELETE con `Authorization: Bearer` y **sin body** → `204` vacío; GET tras DELETE → 404 (D-08). |
| HU-02-AC10 | VERIFIED | Con la BD detenida, `GET /products` → `500 {"statusCode":500,"error":"Internal Server Error","message":"Error interno del servidor"}` y el stack de Prisma aparece **solo en** `docker compose logs backend` (D-15); test unitario del filtro verifica además el redactado de secretos. |

### HU-03 — Autenticación

| Criterio | Estado | Evidencia |
|---|---|---|
| HU-03-AC01 | VERIFIED | `GET /auth/login?username=…&password=…` + header `X-Jwt-Secret` → `200 {accessToken}`; header del JWT `{"alg":"HS256"}`; claims decodificados: `sub`, `username`, `role=admin`. |
| HU-03-AC02 | VERIFIED | Contraseña mala → `401 "Contraseña incorrecta"`; usuario inexistente → `401 "Usuario no existe"` (también en la UI del login). |
| HU-03-AC03 | VERIFIED | Sin token → 401; token manipulado → `401 "Token inválido"`; sin header `X-Jwt-Secret` → `401 "Falta el header X-Jwt-Secret"`. |
| HU-03-AC04 | VERIFIED | Navegador (network): toda petición a la API lleva `authorization: Bearer …` y `x-jwt-secret: cambia-este-secreto`; el token vive en `localStorage` (comprobado con `localStorage.getItem('accessToken')`). |
| HU-03-AC05 | VERIFIED | manager POST y DELETE → `403 "El rol manager no tiene permiso para esta operación"`. |
| HU-03-AC06 | VERIFIED | Navegador: «Cerrar sesión» → token eliminado de `localStorage`, cabecera vuelve a «Iniciar sesión» y redirige al login. |
| Token sin expiración (DoD) | VERIFIED | Claims del token emitido: `exp` **ausente** (`jwt.sign` sin `expiresIn`, D-01); test unitario `expect(payload.exp).toBeUndefined()`. |

### HU-04 — Manager

| Criterio | Estado | Evidencia |
|---|---|---|
| HU-04-AC01 | VERIFIED | Navegador con sesión manager: listado con las 6 columnas (mismos endpoints GET que admin). |
| HU-04-AC02 | VERIFIED | `GET /products/1` como manager → 200 con toda la información; detalle en navegador completo. |
| HU-04-AC03 | VERIFIED | Navegador: como manager solo aparece «Ver» en cada fila; sin «Nuevo producto», «Editar» ni «Eliminar» (además `/products/new` redirige al catálogo). |
| HU-04-AC04 | VERIFIED | API directa como manager: POST → 403, DELETE → 403 (permisos en el backend, no solo en el Front). |
| DoD admin | VERIFIED | Con sesión admin se creó (201), editó (PUT 200), eliminó (204) y volvió a leer el catálogo. |

### Extras

| Criterio | Estado | Evidencia |
|---|---|---|
| HU-E1-AC01 | VERIFIED | `npm.cmd test` documentado en README (backend y frontend); 32 + 9 pruebas en verde. |
| HU-E1-AC02 | VERIFIED | Cobertura de lo pedido: campos obligatorios (`products.service.spec`, `validation.spec`), UPC único (test 409 + `findDuplicateUpc`), login (`auth.service.spec`: éxito, 400, 401 diferenciados, token sin exp), permisos por rol (`roles.guard.spec`: admin pasa, manager 403, sin rol 403). |
| HU-E2-AC01 | VERIFIED | `GET /health` → `200 {"status":"ok","db":"up"}`; con la BD caída → `503 {"message":"La base de datos no responde"}`. |
| HU-E2-AC02 | VERIFIED | `docker-compose.yml`: healthcheck de backend `fetch('http://127.0.0.1:3000/health')`, frontend en `:3001` y `pg_isready` en database; `docker compose ps` → los 3 `healthy` en cascada. |
| HU-E3-AC01 | VERIFIED | Navegador: con LAC elegida las opciones eran `[LAC-LEC, LAC-QUE, LAC-YOG]` con `LAC-LEC` seleccionada; al cambiar a SNK las opciones pasaron a `[SNK-DUL, SNK-GAL, SNK-NUE, SNK-PAP]` y el valor quedó **limpio** (`""`). |

### Integración (sección 6 del prompt)

| Verificación | Estado | Evidencia |
|---|---|---|
| Arranque desde cero según README | VERIFIED | `docker compose down` (sin `-v`) + `docker compose up --build -d` → 3 contenedores healthy; login y catálogo funcionando tras el reinicio. |
| Migraciones en base limpia | VERIFIED | BD nueva `upc_qa_fresh`: `prisma migrate deploy` → *All migrations have been successfully applied*; seed → 2 usuarios; import → 108 productos/5 categorías. BD temporal eliminada después; el volumen del proyecto quedó intacto (108/1 lote/2 usuarios). |
| Importación repetible | VERIFIED | 3 ejecuciones; las 2ª y 3ª detectan el SHA-256 `7166e20c50f7…` y no reprocesan. |
| CORS | VERIFIED | Preflight `OPTIONS /products` → `204` con `Access-Control-Allow-Origin: http://localhost:3001` y `Access-Control-Allow-Headers: authorization,x-jwt-secret`; respuestas reales con `Vary: Origin`. |
| Fechas UTC ISO 8601 | VERIFIED | Respuestas con formato `YYYY-MM-DDTHH:mm:ssZ` sin milisegundos (p. ej. `2025-11-26T17:03:38Z`); validación estricta en API (fecha imposible → 400) y en Front. |
| Estados de carga/vacío/error | VERIFIED | Navegador: «Cargando catálogo…», «No hay productos en el catálogo.», y con la API caída el alert «No se pudo conectar con la API…» (ver BUG-001, corregido). |
| Sin secretos reales en Git | VERIFIED | `git grep` sobre todo el historial: solo aparecen las credenciales **demo** del enunciado (`Admin123!`/`Manager123!`) en seed, README, matriz y prompts — permitidas por D-04; `.env` trackeado es solo la URL demo de PostgreSQL; sin tokens, claves privadas ni credenciales personales. |
| Documentación | VERIFIED | README con arranque rápido, credenciales, importación CLI, pruebas, desarrollo local, estructura, decisiones y riesgos D-02. |
| Commits incrementales | VERIFIED | 15 commits Conventional en español (`feat`, `fix`, `test`, `chore`, `docs`) con push a `origin/main` en cada fase. |

---

## 3. Comandos ejecutados

```bash
# Suites automatizadas
cd backend  && npm.cmd test     # 32/32
cd frontend && npm.cmd test     # 9/9
cd backend  && npm.cmd run build ; cd ../frontend && npm.cmd run build

# Infraestructura
docker compose up --build -d            # 3 healthy
docker compose down && docker compose up --build -d   # arranque desde cero (sin -v)
docker compose ps
docker compose stop database            # provocar 500 (D-15) y 503 en /health
docker compose start database
docker compose stop/start backend       # provocar estado de error en el Front
docker compose exec backend node dist/import/import-cli.js data/productos.csv   # x3 (idempotencia)

# Base de datos (psql por stdin)
SELECT … FROM "Category"/"Subcategory"/"Product"/"User";   # conteos y huérfanos
SELECT … FROM "ImportBatch"/"ImportQuarantine";            # trazabilidad 120=108+12

# BD limpia (volumen intacto)
psql: CREATE DATABASE upc_qa_fresh;
backend: DATABASE_URL=… npx prisma migrate deploy ; node dist/seed.js ; node dist/import/import-cli.js
psql: DROP DATABASE upc_qa_fresh;

# Batería de API (curl) — ver §4
GET/POST/PUT/DELETE /products, /auth/login, /categories, /health, OPTIONS preflight

# Validador contra CSV de casos difíciles (temporal, sin BD)
node qa-validate.js qa-casos-especiales.csv

# Git
git log --oneline -15 ; git grep -I -E 'Admin123|BEGIN…|ghp_|sk-' $(git log --all --format=%H) --
```

Evidencia de navegador (Chromium real contra `localhost:3001`): login admin/manager, 401 diferenciado, listado 108/109/108, alta con confirmación, edición, borrado con confirmación, manager sin opciones de escritura, detalle, doble chequeo de duplicado, selects dependientes (HU-E3), logout, cabecera tras login, estados de carga/vacío/error, `network.list` con los headers de cada petición.

---

## 4. Resultados reales (extractos)

```
# Importación (3ª ejecución)
[import] El archivo ya fue importado (lote #1, 7166e20c50f7…).
[import] No se procesa de nuevo. Productos en BD: 108.

# Resumen real (1ª ejecución)
Leídas: 120  =  Cargadas: 108  +  En cuarentena: 12   (filas de datos en el archivo: 120)
Cuarentena: DUPLICATE_UPC:2, UPC_FORMAT:3, MISSING_DESCRIPTION:1, MISSING_CATEGORY:1,
            MISSING_SUBCATEGORY:1, SUBCATEGORY_MISMATCH:1, INVALID_DATE:2, COLUMN_COUNT:1
Líneas: 11, 17, 32, 39, 45, 76, 81, 86, 91, 101, 106, 116
Warnings: 49 (UPC_CHECKSUM), 54 (TRIM), 62 (UPPERCASE), 96 (SOURCE_ID_DUPLICATE), 111 (DATE_ORDER)
Totales en BD: productos=108, categorías=5, subcategorías=17

# API (códigos reales)
login OK 200 · pass mala 401 "Contraseña incorrecta" · inexistente 401 "Usuario no existe"
sin parámetros 400 · sin X-Jwt-Secret 401 · sin token 401 · token falso 401 "Token inválido"
listado 200 · detalle 200 · id inexistente 404 · campos ausentes 400 · UPC duplicado 409
subcategoría ajena 400 · POST 201 (auditoría persiste) · PUT 200 (conserva dateAdded/addedBy)
DELETE 204 vacío → GET 404 · manager POST/DELETE 403 · /health 200 {"status":"ok","db":"up"}
BD caída: GET /products 500 genérico (stack solo en logs) · /health 503
Preflight OPTIONS 204 con allow-origin/headers correctos

# Pruebas
Backend:  Test Suites: 5 passed | Tests: 32 passed
Frontend: Test Suites: 1 passed | Tests:  9 passed

# Casos difíciles del CSV (validador puro)
leidas=10 cargadas=3 cuarentena=7
  3:DUPLICATE_UPC 4:MISSING_DESCRIPTION 5:UPC_FORMAT 6:MISSING_CATEGORY
  7:INVALID_DATE 10:SUBCATEGORY_MISMATCH 11:COLUMN_COUNT
  OK: coma dentro de comillas, comillas escapadas, UPC con ceros iniciales
```

---

## 5. Defectos

| ID | Criterio | Severidad | Pasos | Esperado | Actual | Evidencia | Estado | Responsable |
|---|---|---|---|---|---|---|---|---|
| BUG-001 | HU-02 (estados de error, integración) | Minor | Detener `backend`, abrir `/products` | Mostrar el error de conexión sin estados contradictorios | Además del alert de error se mostraba «No hay productos en el catálogo.» | Navegador con backend detenido (captura en sesión) | **CERRADO** — fix en `frontend/src/app/products/page.tsx`: con error se muestra «No se pudo cargar el catálogo…»; verificado repitiendo la prueba | OpenCode |
| BUG-002 | HU-E2-AC01 (calidad del mensaje) | Minor | `docker compose stop database` y `GET /health` | Respuesta `503` con mensaje útil | `message` vacío (`""`) al pasar `{status,db}` como argumento de la excepción | `curl http://localhost:3000/health` con BD detenida | **CERRADO** — `health.controller.ts` lanza `ServiceUnavailableException('La base de datos no responde')`; reverificado: `503 {"message":"La base de datos no responde"}` y 32/32 tests en verde | OpenCode |

**Defectos abiertos: 0.** Ambos detectados en esta ronda de QA fueron corregidos y reverificados con la misma prueba que los descubrió.

---

## 6. Riesgos

Riesgos **del enunciado**, no defectos (ya documentados en la matriz y el README):

1. **Secreto JWT en el navegador** (`NEXT_PUBLIC_JWT_SECRET`, D-02): cualquiera con el bundle puede firmar tokens. Aceptado para la prueba; en producción iría en el servidor.
2. **Token sin expiración** (D-01): un token filtrado vale para siempre. Requisito explícito del PDF.
3. **Contraseña en query string** en el login (PDF §9): puede quedar en logs de proxy. Requisito del PDF.
4. **CORS abierto** a cualquier origen: la API acepta peticiones de cualquier origen (solo se listan los headers permitidos).
5. ~~**`.env` en el repositorio** (D-04)~~ **REVERTIDO por seguridad**: el `.env` ya no se trackea; usar `.env.example` como plantilla.
6. **`UpcCode` como `VARCHAR(12)`** (D-05): el PDF pedía campo numérico; se eligió texto para preservar ceros iniciales (12 dígitos garantizados por validación `^\d{12}$`). Decisión aprobada.

---

## 7. Pruebas pendientes

- **QA exploratorio visual** (responsive en móvil, navegación con teclado, lectores de pantalla): no ejecutado en esta ronda; el marcado incluye `label`, `aria-invalid`, `aria-describedby` y roles, pero sin evidencia formal.
- **Cobertura de código con métrica** (`--coverage`): las pruebas cubren los criterios exigidos por HU-E1-AC02, pero no se generó informe de cobertura porcentual.
- **Pruebas de carga/rendimiento**: fuera del alcance del PDF.
- **Recorrido del flujo completo en el PDF de impresión** (§7–§10): los flujos pedidos están probados; no se re-validó línea por línea la redacción del PDF contra la UI.

---

## 8. Recomendación

**ACEPTAR.**

- Los 31 criterios de la matriz están `VERIFIED` con evidencia reproducible (comandos y flujos de navegador descritos en este informe).
- No hay defectos abiertos; los dos detectados (BUG-001 y BUG-002, ambos Minor) fueron corregidos y reverificados.
- Las desviaciones respecto al PDF son exclusivamente las decisiones aprobadas por el responsable (D-08, D-15, D-11, D-05), ya reflejadas en la matriz.
- Los riesgos restantes son inherentes al enunciado y están documentados.

Siguiente paso: **revisión final** (`ia/prompts/04-final-review.md`).

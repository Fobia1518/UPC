# Contratos de API congelados — Catálogo de Productos UPC

- **Estado:** APROBADO (2026-12-05). Fuente única para backend y frontend (D-09).
- **Decisiones:** D-01 (JWT sin expiración), D-02 (`X-Jwt-Secret` vía `AuthService`), D-05 (`VARCHAR(12)`), D-08 (`DELETE` → 204), D-11 (sin `POST /load`), D-14 (auditoría del cliente), D-15 (500 genérico).
- **Fuente de verdad del requisito:** `docs/PruebaTecnica_Productos_UPC.pdf`. Las desviaciones están marcadas como tales.

## 1. Comunes a todas las peticiones

- Header obligatorio: `X-Jwt-Secret` (valor de `NEXT_PUBLIC_JWT_SECRET`); validado/firmado dentro de `AuthService` (D-02, adaptación insegura documentada).
- `Content-Type: application/json` en peticiones con body.
- GET protegidos y `DELETE`: header `Authorization: Bearer <token>`.
- `POST /products`, `PUT/PATCH /products/:id`: campo `token` en el body (junto a los campos del producto), obligatorio, no persistido.
- Fechas en respuestas: `YYYY-MM-DDTHH:mm:ssZ` (UTC, sin milisegundos).
- Errores (formato): `{ "statusCode": number, "error": string, "message": string }`.
  - `400` validación (lista de campos obligatorios/inválidos en `message`)
  - `401` sin token / token inválido / credenciales inválidas
  - `403` rol sin permiso
  - `404` recurso inexistente
  - `409` UPC duplicado
  - `500` `{statusCode: 500, error: "Internal Server Error", message: "Error interno del servidor"}` — detalle técnico solo en logs (D-15)

## 2. Endpoints

| Método | Ruta | Rol | Entrada | Respuesta |
|---|---|---|---|---|
| GET | `/auth/login?username=…&password=…` | — | `X-Jwt-Secret` | `200 {accessToken}` · `400` sin parámetros · `401` diferenciando «usuario no existe» vs «contraseña incorrecta» |
| GET | `/products` | admin, manager | Bearer | `200` array completo ordenado por `id` (sin paginar) |
| GET | `/products/:id` | admin, manager | Bearer | `200` producto · `404` |
| POST | `/products` | admin | body + `token` | `201` producto creado · `400`/`401`/`403`/`409` |
| PUT | `/products/:id` | admin | body + `token` | `200` producto actualizado · `400`/`401`/`403`/`404`/`409` |
| PATCH | `/products/:id` | admin | body + `token` | idéntico a PUT |
| DELETE | `/products/:id` | admin | Bearer, **sin body** | **`204` sin contenido** (D-08; el PDF proponía `GET /products/:id/delete`) · `401`/`403`/`404` |
| GET | `/categories` | admin, manager | Bearer | `200 [{categoryCode}]` |
| GET | `/categories/:categoryCode/subcategories` | admin, manager | Bearer | `200 [{subCategoryCode, categoryCode}]` |
| GET | `/health` | — | — | `200 {status: "ok", db: "up"}` · `503` si la BD no responde |
| POST | `/load` | — | — | **NO SE IMPLEMENTA** (D-11: importación por comando CLI) |

## 3. Producto

JSON de respuesta:

```json
{
  "id": 1,
  "sourceId": 1,
  "upcDescription": "Leche Entera 1L",
  "upcCode": "010433218194",
  "categoryCode": "LAC",
  "subCategoryCode": "LAC-LEC",
  "dateAdded": "2026-03-15T10:00:00Z",
  "updatedDate": "2026-03-15T10:00:00Z",
  "addedBy": "admin@prueba.local",
  "modifiedBy": "admin@prueba.local"
}
```

- `categoryCode` se deriva de `subCategoryCode` (no se recibe como fuente de verdad; si se envía, debe coincidir → 400).
- `id`: PK autoincremental usada en `/products/:id` (D-10). `sourceId`: `Id` original del CSV, solo trazabilidad, nullable, no único.

DTO de escritura (crear/editar):

- Obligatorios: `upcCode`, `categoryCode`, `subCategoryCode` (PDF §6) y `upcDescription` (D-12: no se inventan descripciones, pero sí se exige el campo).
- `upcCode`: cadena exacta de 12 dígitos `^\d{12}$` (D-05, `VARCHAR(12)` conserva ceros iniciales); único → `409` (en edición se excluye el propio `id`).
- `subCategoryCode` debe existir y pertenecer a `categoryCode` → `400` si no.
- Auditoría (HU-02-AC07 / D-14): `dateAdded`, `addedBy`, `updatedDate`, `modifiedBy` aceptados del Front con defaults:
  - Alta: si faltan → `dateAdded`/`updatedDate` = ahora (UTC), `addedBy`/`modifiedBy` = usuario del token.
  - Edición: conserva `dateAdded`/`addedBy` si no vienen; `updatedDate` = ahora y `modifiedBy` = usuario del token si no vienen.

## 4. Login y JWT

- `GET /auth/login?username=…&password=…` (credenciales en query string, riesgo documentado del PDF).
- Contraseñas almacenadas con **bcrypt** (D-07, desviación frente a legibilidad del PDF).
- JWT HS256 con claims: `sub` (id), `username`, `role` (`admin` | `manager`). **Sin `exp`** (D-01). Firmado con el secreto recibido en `X-Jwt-Secret` a través de `AuthService` (D-02).
- Respuesta: `200 { "accessToken": "<jwt>" }`.
- El Front guarda el token en `localStorage` (clave `accessToken`); lo envía en Bearer (GET/DELETE) o en body (crear/editar).

## 5. Matriz de permisos

| Rol | GET | POST/PUT/PATCH | DELETE |
|---|---|---|---|
| admin | sí | sí | sí |
| manager | sí | **403** | **403** |

## 6. Importación (CLI, D-11)

- Comando único documentado en el README (p. ej. `npm run import` dentro del contenedor backend).
- Trzabilidad completa: `120 = 108 cargados + 12 en cuarentena` (D-06), resumen reconciliado obligatorio, sin pérdidas silenciosas, idempotente (D-12).

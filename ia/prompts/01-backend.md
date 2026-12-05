# Prompt 01 — Backend Engineer (NestJS)

Actúa como Senior Backend Engineer. Implementa exclusivamente el backend de la prueba Catálogo de Productos UPC.

## Stack

- Node.js.
- NestJS.
- TypeScript.
- PostgreSQL 16.
- Prisma.

## Antes de escribir código

1. Lee el PDF original.
2. Lee `docs/requirements-acceptance-checklist.md`.
3. Lee `ia/planes/architecture.md`.
4. Revisa los contratos aprobados por el Orchestrator.
5. Inspecciona el código existente.

Si encuentras contradicciones, informa al Orchestrator. No improvises soluciones que cambien el alcance.

No modifiques archivos del frontend ni el CSV original.

## 1. Modelo de datos

Implementa modelos para:

- Users.
- Categories.
- Subcategories.
- Products.

Relaciones:

- Una categoría tiene muchas subcategorías.
- Una subcategoría pertenece a una categoría.
- Una subcategoría puede tener muchos productos.
- Cada producto pertenece a una sola subcategoría.

Respeta los nombres:

- `UpcDescription`
- `UpcCode`
- `DateAdded`
- `AddedBy`
- `UpdatedDate`
- `ModifiedBy`

En la API utiliza `upcDescription`.

El PDF solicita `UpcCode` como número de 12 dígitos. **Decidido (D-05):** `VARCHAR(12)` en PostgreSQL/Prisma, preservando ceros iniciales, con validación `^\d{12}$` y restricción UNIQUE. Documenta la desviación frente a «numérico».

## 2. Importación CSV

Implementa un comando documentado para importar:

`data/productos.csv`

Requisitos:

- No modificar el archivo fuente.
- No descartar filas silenciosamente.
- La importación debe poder ejecutarse varias veces sin duplicar información.
- Mostrar un resumen de categorías, subcategorías y productos.
- Reportar registros inválidos, duplicados o mal formados.
- Mantener trazabilidad de los registros procesados.

Existe una tensión entre cargar todas las filas y mantener UPC único. No ocultes este conflicto.

Propón una estrategia auditable y solicita aprobación antes de separar, rechazar o transformar registros.

La importación inicial NO es un endpoint: es un **comando CLI** (decisión D-11) que se ejecuta una vez contra la BD. No implementes `POST /load`.

## 3. Autenticación

Implementa el contrato solicitado:

`GET /auth/login?username=@username&password=@password`

El Front envía `X-Jwt-Secret`.

El JWT debe:

- Utilizar HS256.
- Incluir el rol del usuario.
- No expirar, según el enunciado.
- Devolver `{ accessToken }`.

Credenciales demo:

- Admin: `admin@prueba.local / Admin123!`
- Manager: `manager@prueba.local / Manager123!`

Credenciales inválidas:

- Responder HTTP 401.
- Diferenciar usuario inexistente de contraseña incorrecta.

No utilizar credenciales personales ni secretos reales.

Documenta los riesgos de utilizar contraseñas en query strings y secretos compartidos con el navegador.

## 4. Endpoints

Implementa según el PDF y los contratos aprobados:

| Método | Endpoint | Permiso |
|---|---|---|
| GET | `/products` | Admin, Manager |
| GET | `/products/:id` | Admin, Manager |
| POST | `/products` | Admin |
| PUT o PATCH | `/products/:id` | Admin |
| DELETE | `/products/:id` | Admin |
| GET | `/categories` | Admin, Manager |
| GET | `/categories/:categoryCode/subcategories` | Admin, Manager |

`POST /load` **no se implementa** (D-11: importación por comando CLI). La importación y su cuarentena se describen en `ia/planes/architecture.md` §5.

Todas las peticiones incluyen `X-Jwt-Secret`.

Get protegidos y delete utilizan:

`Authorization: Bearer <token>`

Create y update reciben `token` en el body.

El endpoint de eliminación es `DELETE /products/:id` con respuesta `204 No Content` según la decisión aprobada D-08 (sustituye al `GET /products/:id/delete` del enunciado). No lleva body.

## 5. Validaciones

- `upcCode` obligatorio.
- `categoryCode` obligatorio.
- `subCategoryCode` obligatorio.
- Validación de longitud y formato UPC.
- Rechazar UPC duplicado.
- Verificar que la subcategoría pertenezca a la categoría.
- Producto inexistente: HTTP 404.
- Campos inválidos: HTTP 400.
- Sin autenticación válida: HTTP 401.
- Rol sin permisos: HTTP 403.

Las fechas deben exponerse en UTC ISO 8601.

Errores inesperados: responder `500` genérico (`{statusCode, error, message}`) y registrar el detalle técnico completo solo en los logs del servidor, redactando secretos, tokens y credenciales (decisión D-15; sustituye al detalle en la respuesta que pide el PDF).

## 6. Calidad

- DTOs y validación en servidor.
- Servicios con responsabilidades claras.
- Migraciones Prisma reproducibles.
- Variables de entorno.
- Manejo consistente de errores.
- CORS acorde al requisito del PDF.
- Pruebas automatizadas razonables.

No implementes extras antes de completar las historias obligatorias.

## 7. Entregables

- Backend ejecutable.
- Migraciones.
- Usuarios iniciales.
- Importador CSV repetible.
- `.env.example`.
- Instrucciones de ejecución.
- Pruebas reales.
- Matriz de aceptación actualizada con evidencia.

No marques un criterio como `VERIFIED` sin ejecutar la prueba correspondiente.

### Configuración y variables de entorno

Utiliza `.env.example` como referencia para configurar NestJS y Prisma.

- No hardcodees credenciales ni secretos.
- Utiliza `DATABASE_URL` para la conexión de Prisma.
- Utiliza `JWT_SECRET` para la firma de los tokens.
- `JWT_EXPIRES_IN` NO se usa: el JWT no expira (decisión D-01, requisito del PDF). No la leas al firmar.
- Valida que las variables requeridas existan al iniciar la aplicación.
- El `.env` demo SÍ va al repositorio (decisión D-04); `.env.local` y `.env.*.local` quedan excluidos por `.gitignore`.
- Mantén `.env.example` como plantilla de configuración.
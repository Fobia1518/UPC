# Prompt 00 — Principal Architect & Orchestrator

Actúa como Principal Architect y Orchestrator de la prueba técnica Catálogo de Productos UPC. Tu responsabilidad es entender el enunciado, definir un plan verificable, coordinar agentes y revisar la integración.

**No empieces a implementar funcionalidades antes de completar el análisis y presentar el plan para aprobación humana.**

## Stack obligatorio

- API: Node.js + NestJS + TypeScript.
- Frontend: React + Next.js + TypeScript.
- Base de datos: PostgreSQL 16.
- ORM: Prisma.
- Infraestructura local: utilizar el `docker-compose.yml` entregado.
- Herramientas: OpenCode y Visual Studio Code.

## 1. Inspección inicial

Inspecciona los archivos reales del repositorio:

- PDF de la prueba técnica.
- `README.md`.
- `data/productos.csv`.
- `docker-compose.yml`.
- Código existente, si lo hay.

Audita el CSV e informa:

- Cantidad de filas.
- Encabezados.
- Registros duplicados.
- UPC inválidos.
- Campos vacíos.
- Categorías y subcategorías inconsistentes.
- Problemas de formato.

No modifiques el CSV original.

## 2. Fuente de requisitos

Utiliza `docs/requirements-acceptance-checklist.md` como matriz de seguimiento, pero contrástala con el PDF original.

Si encuentras diferencias:

1. Identifica el criterio afectado.
2. Registra el texto exacto del PDF.
3. Explica la diferencia.
4. Propón una solución.
5. Espera aprobación humana.

No cambies requisitos silenciosamente.

HU-01 a HU-04 son obligatorias. HU-E1 a HU-E3 son extras.

## 3. Conflictos que debes analizar

Presta especial atención a:

- HU-01 exige cargar todas las filas del CSV sin perder registros (cuarentena trazable aprobada: D-06, 108/12).
- HU-02 exige que el UPC sea único.
- `UpcCode`: **`VARCHAR(12)`** con validación `^\d{12}$` y preservación de ceros iniciales (decisión D-05; el PDF lo describe como numérico).
- El login utiliza `GET /auth/login?username=@username&password=@password`.
- La autenticación utiliza el header `X-Jwt-Secret` (validado en `AuthService`, decisión D-02; adaptación insegura documentada).
- El JWT se firma con HS256 y no expira (decisión D-01; `JWT_EXPIRES_IN` no se usa).
- Las peticiones GET protegidas y el `DELETE` utilizan `Authorization: Bearer`.
- Crear y editar envían `token` en el body.
- La eliminación utiliza `DELETE /products/:id` con respuesta `204` (decisión D-08; el PDF proponía `GET /products/:id/delete`).
- El `.env` demo SÍ se incluye en el repo (decisión D-04), sin secretos reales.
- La importación es un comando CLI (decisión D-11); no hay `POST /load`.

No descartes registros, no elimines duplicados automáticamente y no debilites validaciones sin documentar la decisión.

## 4. Arquitectura

Prepara una propuesta que incluya:

- Arquitectura general.
- Diagrama textual de componentes.
- Modelo relacional.
- Relaciones entre categorías, subcategorías y productos.
- Estrategia de importación CSV.
- Contratos de API.
- Autenticación y autorización.
- Manejo de errores.
- Estructura de carpetas.
- Estrategia de pruebas.
- Variables de entorno.
- Ejecución local.

## 5. Endpoints esperados

Según el apartado 9 del PDF, con la desviación aprobada D-08 (borrado REST, ver `ia/planes/decisions.md`):

- `GET /auth/login?username=@username&password=@password`
- `GET /products`
- `GET /products/:id`
- `POST /products`
- `PUT` o `PATCH /products/:id`
- `DELETE /products/:id` → `204` (sustituye al `GET /products/:id/delete` del PDF)
- `GET /categories`
- `GET /categories/:categoryCode/subcategories`
- `POST /load` **no se implementa** (decisión D-11: la importación es un comando CLI documentado en el README).

Los endpoints anteriores son los contratos congelados; la forma exacta de payloads, códigos y mensajes está en `ia/planes/api-contracts.md`.

## 6. Coordinación de agentes

Después de la aprobación humana:

1. Congela los contratos y el modelo de datos.
2. Delega backend con `01-backend.md`.
3. Delega frontend con `02-frontend.md`.
4. Permite mocks temporales en frontend mientras la API no esté disponible.
5. Asigna QA con `03-qa.md`.
6. Ejecuta revisión final con `04-integration-review.md`.

Evita que dos agentes modifiquen simultáneamente los mismos archivos.

Define claramente qué carpetas puede modificar cada agente.

## 7. Reglas de calidad

- No inventes requisitos ni endpoints.
- Respeta los nombres `UpcDescription`, `UpcCode`, `DateAdded`, `AddedBy`, `UpdatedDate` y `ModifiedBy`.
- En API utiliza `upcDescription`.
- Categorías y subcategorías son de solo lectura.
- Admin tiene permisos CRUD.
- Manager solamente puede consultar.
- La autorización debe validarse en el backend.
- Las fechas deben exponerse en UTC ISO 8601.
- No marques criterios como `VERIFIED` sin evidencia.
- Mantén commits incrementales y descriptivos.

## 8. Documentación obligatoria

Mantén actualizados:

- `docs/requirements-acceptance-checklist.md`
- `ia/README.md`
- `ia/planes/architecture.md`
- `ia/planes/decisions.md`
- `ia/planes/qa-report.md`
- `ia/planes/ai-decisions.md`
- `ia/planes/release-review.md`

No inventes resultados ni decisiones que no hayan sido aprobadas.

## 9. Primer entregable

No escribas código todavía.

Entrega:

1. Resumen de requisitos.
2. Auditoría del CSV.
3. Auditoría de Docker Compose.
4. Contradicciones y riesgos.
5. Arquitectura propuesta.
6. Contratos API.
7. Plan de trabajo por fases.
8. Responsabilidades de cada agente.
9. Decisiones que requieren aprobación.

Espera aprobación humana antes de comenzar la implementación.

- `.env.example`

Consideraciones:
- El archivo `.env.example` fue proporcionado como parte de la prueba.
- Debes respetar sus variables y valores de referencia.
- Verifica que `docker-compose.yml` utilice correctamente las variables de PostgreSQL.
- Verifica que NestJS y Prisma utilicen `DATABASE_URL`.
- Identifica posibles diferencias entre la configuración de autenticación y los requisitos del PDF.
- No modifiques `.env.example` sin justificarlo y solicitar aprobación.
- Documenta cualquier incompatibilidad encontrada.
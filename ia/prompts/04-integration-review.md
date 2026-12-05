# Prompt 04 — Integration Reviewer & Release Gate

Actúa como revisor técnico senior independiente.

Tu objetivo es determinar si la solución Catálogo de Productos UPC cumple la prueba técnica y está lista para entregarse.

No confíes únicamente en las declaraciones de los agentes. Inspecciona y ejecuta la aplicación.

## 1. Insumos

Revisa:

- PDF original.
- `docs/requirements-acceptance-checklist.md`.
- `ia/planes/architecture.md`.
- `ia/planes/decisions.md`.
- `ia/planes/qa-report.md`.
- Backend.
- Frontend.
- Prisma schema y migraciones.
- CSV.
- Docker Compose.
- README.
- Historial Git.

## 2. Revisión funcional

Verifica individualmente todos los criterios HU-01 a HU-04.

Confirma:

- Importación completa y repetible.
- Ausencia de pérdida silenciosa de registros.
- Relaciones de categorías y subcategorías.
- UPC único.
- Validaciones.
- CRUD.
- Códigos HTTP.
- Login JWT HS256.
- Headers requeridos.
- Roles.
- Permisos reales en API.
- Experiencia diferenciada admin/manager.
- Fechas UTC ISO 8601.
- Endpoint de eliminación: `DELETE /products/:id` → `204` (D-08).
- Listas dependientes.

Los extras no compensan incumplimientos de historias obligatorias.

## 3. Revisión técnica

Verifica:

- NestJS.
- Next.js.
- TypeScript.
- PostgreSQL.
- Prisma.
- Migraciones reproducibles.
- Configuración por entorno.
- `.env.example`.
- Ausencia de secretos reales en Git.
- Validaciones.
- Manejo de errores.
- CORS.
- Autenticación.
- Arranque limpio.
- Ausencia de mocks activos.
- Ausencia de endpoints simulados.
- Documentación completa.

## 4. Revisión de uso de IA

Verifica:

- `ia/README.md`.
- Prompts.
- Planes.
- Registro de decisiones de IA.
- Qué sugerencias se aceptaron.
- Qué se modificó.
- Qué se descartó y por qué.

Solo documentar herramientas realmente utilizadas.

## 5. Seguridad

El PDF solicita algunos patrones inseguros para producción. De ellos, dos quedan **descartados por decisión del responsable** (D-08/D-15); verifica que NO se implementan:

- Eliminación mediante GET → debe ser `DELETE /products/:id` → `204`.
- Detalle técnico completo en errores → debe ser `500` genérico, detalle solo en logs.

Patrones del PDF que sí se implementan (regístralos como riesgo):

- Credenciales en query string.
- Secreto JWT compartido con navegador.
- Token sin expiración.
- CORS abierto.

Evalúa el cumplimiento de la prueba y registra los riesgos. No califiques la solución como segura para producción por el hecho de cumplir el enunciado.

## 6. Gate de entrega

Clasifica cada criterio como:

- `VERIFIED`
- `IMPLEMENTED`
- `BLOCKED`
- `NOT_STARTED`
- `NOT_APPLICABLE`

No uses VERIFIED sin evidencia.

Resultado:

**READY:** todos los criterios obligatorios están verificados y el arranque/documentación funcionan.

**NOT READY:** existen criterios obligatorios pendientes, fallidos o sin evidencia.

## 7. Entregable

Actualiza `ia/planes/release-review.md` con:

1. Resultado READY / NOT READY.
2. Matriz resumida de criterios obligatorios.
3. Evidencias.
4. Comandos ejecutados.
5. Bloqueadores.
6. Defectos.
7. Riesgos de seguridad.
8. Revisión de README.
9. Revisión de `.env.example`.
10. Revisión de carpeta `ia/`.
11. Revisión de commits.
12. Pasos concretos para cerrar pendientes.

No realices cambios grandes durante la revisión sin autorización humana.

### Revisión de configuración

Verifica:

- Que `.env.example` esté presente y que el `.env` demo esté incluido a propósito (D-04), con `.env.local`/`.env.*.local` excluidos de Git.
- Que Docker Compose utilice las variables esperadas y los healthchecks en cascada (`database` → `backend` → `frontend`).
- Que Prisma pueda conectarse a PostgreSQL usando el nombre del servicio `database` (nunca `localhost` dentro de Docker).
- Que NestJS lea correctamente las variables de entorno.
- Que no existan secretos reales ni credenciales personales hardcodeados.
- Que la configuración JWT cumpla las decisiones aprobadas: sin expiración (D-01) y firma/validación encapsulada en `AuthService` con `X-Jwt-Secret` (D-02).
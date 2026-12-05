# Registro de decisiones asistidas por IA

Este documento registra las decisiones tomadas con apoyo de herramientas de inteligencia artificial durante el desarrollo.

| Fecha | Herramienta/modelo | Tarea | Resultado generado | Decisión | Motivo y revisión |
|---|---|---|---|---|---|
| | | | | Aceptado / Modificado / Descartado | |
| 2026-12-05 | OpenCode (modelo de la sesión: pendiente de consignar por el responsable antes de la entrega) | Fase 1: análisis de requisitos, auditoría del CSV y propuesta de arquitectura, sin código | `ia/planes/architecture.md`, `ia/planes/decisions.md` y esta fila | **Pendiente de revisión humana** (no aceptado automáticamente) | Propuestas contrastadas contra el PDF original y con conteos reproducibles del CSV (120 filas = 108 cargables + 12 en cuarentena). Decisiones D-01…D-14 sin aprobar; el responsable debe revisarlas y registrar aquí aceptación, modificaciones o descartes. Sin verificación de código porque en esta fase no se implementa nada. |
| 2026-12-05 | Responsable del proyecto (decisión humana, no de IA) | Cambio de contrato de borrado y de manejo de errores 500 frente al PDF | D-08 y D-15 en `decisions.md`; `architecture.md` §1, §2, §7, §8, §10, §11 actualizados | **Aceptado** (decisión del responsable) | Decisión humana: sustituir `GET /products/:id/delete` por **`DELETE /products/:id` → `204 No Content`** (estándar REST) y dejar el error 500 sin detalle técnico expuesto al cliente (respuesta genérica, detalle solo en logs). Motivo: cumplir estándares REST en lugar de patrones inseguros/no idiomáticos del enunciado. Efecto registrado: desviación documentada de HU-02-AC09/AC10. Revisado por: responsable. Verificación técnica: pendiente de implementación (fase posterior). |
| 2026-12-05 | Responsable del proyecto (decisión humana, no de IA) | Propagación de D-08/D-15 a prompts y matriz de aceptación | `ia/prompts/00`, `01`, `02`, `03`, `04` y `docs/requirements-acceptance-checklist.md` actualizados | **Aceptado** (instrucción explícita del responsable: «actualiza esos archivos con la nueva decisión») | Cada archivo referencia ahora `DELETE /products/:id` → 204 y 500 genérico con detalle en logs, citando D-08/D-15 y conservando el texto del PDF como contexto. En la matriz: cabecera de desviaciones, HU-02-AC09, HU-02-AC10, tabla de endpoints y lista de riesgos. Contraste contra el PDF previo a cada edición. Verificación técnica: pendiente de implementación. |
| 2026-12-05 | Responsable del proyecto (decisión humana, no de IA) | Aprobación global de D-01…D-07 y D-09…D-14 con instrucciones específicas | `ia/planes/decisions.md` reescrito (§B con el contenido de cada aprobación), `ia/planes/architecture.md` (§2, §3, §5–§11), `ia/planes/api-contracts.md` (nuevo, contratos congelados), matriz (`POST /load` → no implementado, cabecera) y prompts 00/01/04 actualizados | **Aceptado** (instrucción explícita del responsable) | D-01 JWT sin expirar; D-02 `X-Jwt-Secret` vía `AuthService`; D-03 compose de 3 contenedores (database/backend/frontend con healthchecks, red interna, volumen, migraciones controladas); D-04 `.env` demo en repo; D-05 `VARCHAR(12)`; D-06 cuarentena 108/12; D-07 bcrypt; D-09 convenciones de contrato; D-10 PK autoincremental + `SourceId`; D-11 importación CLI (sin `POST /load`); D-12 reglas de normalización sin inventar datos; D-13 Node 22 LTS + `npm.cmd`; D-14 auditoría del Front con defaults. D-08/D-15 sin cambios. Verificación técnica: pendiente de implementación (Fase 2). |
| 2026-12-05 | OpenCode (modelo de la sesión: pendiente de consignar por el responsable antes de la entrega) | Fase 2, configuración inicial: infraestructura Docker y contratos, sin agentes en paralelo | `docker-compose.yml` (3 servicios + healthchecks + volumen), `.env`, `.env.example`, `.gitignore` | **Pendiente de revisión humana** | Implementa D-03/D-04/D-13: compose con `database` (postgres:16, `pg_isready`), `backend` (Nest/Prisma, `/health`) y `frontend` (Next), en cascada `service_healthy` sobre red interna `upcsoft-net`, volumen `upcsoft-postgres-data`, `DATABASE_URL` con host `database`, `NEXT_PUBLIC_API_URL=http://localhost:3000`, puertos 5432/3000/3001. Sin `down -v`. Código de aplicación aún no creado (`backend/` y `frontend/` vacíos): toca en siguientes pasos andamiaje Nest/Next, `schema.prisma` + migración y seed. |

## Instrucciones

Registrar únicamente usos reales.

Para cada decisión importante indicar:

- Qué propuso la IA.
- Qué se implementó finalmente.
- Si se modificó la propuesta.
- Si se descartó, explicar por qué.
- Quién revisó el resultado.
- Cómo se verificó técnicamente.

No incluir tokens, secretos ni credenciales reales.
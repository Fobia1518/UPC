# Prompt 02 — Frontend Engineer (Next.js)

Actúa como Senior Frontend Engineer. Implementa el frontend de la prueba Catálogo de Productos UPC.

## Stack

- React.
- Next.js.
- TypeScript.

## Antes de codificar

Lee:

- PDF original.
- `docs/requirements-acceptance-checklist.md`.
- `ia/planes/architecture.md`.
- Contratos API aprobados.

No modifiques backend, base de datos ni CSV.

Si un contrato no está definido, consulta al Orchestrator. Puedes utilizar mocks temporales, pero deben estar claramente identificados.

## 1. Login

Implementa formulario con:

- Username.
- Password.

Consumir:

`GET /auth/login?username=@username&password=@password`

Enviar header:

`X-Jwt-Secret`

Al iniciar sesión:

- Guardar `accessToken` en `localStorage`.
- Obtener el rol del JWT.
- Redirigir al catálogo.
- Adaptar la interfaz según el rol.

Al cerrar sesión:

- Eliminar el token.
- Regresar al login.

Mostrar errores 401 diferenciando usuario inexistente y contraseña incorrecta.

El control de permisos real siempre debe existir en la API.

## 2. Catálogo de productos

Implementa una tabla con:

- `UpcDescription`.
- `UpcCode`.
- Categoría.
- SubCategoría.
- Fecha de alta.
- Fecha de modificación.

Funciones:

- Listar productos.
- Consultar detalle.
- Mostrar estados de carga.
- Mostrar estado vacío.
- Mostrar errores.

El manager puede consultar, pero no debe ver opciones para crear, editar o eliminar.

## 3. Crear y editar productos

Solo admin.

Formulario con los campos correspondientes al modelo.

Campos obligatorios:

- `upcCode`.
- `categoryCode`.
- `subCategoryCode`.

Requisitos:

- Cargar categorías desde API.
- Cargar subcategorías correspondientes a la categoría seleccionada.
- Validar que la subcategoría pertenezca a la categoría.
- Al cambiar categoría, recargar subcategorías y limpiar la selección anterior.
- Antes de guardar, consultar el listado completo y verificar UPC duplicado.
- En edición, excluir el producto actual de la comparación.
- Enviar `DateAdded`, `AddedBy`, `UpdatedDate` y `ModifiedBy`, según HU-02-AC07.
- Mostrar confirmación.
- Actualizar el listado después de guardar.

## 4. Eliminación

Solo admin.

- Solicitar confirmación.
- Consumir exactamente el método y endpoint aprobados.
- Actualizar el listado después de eliminar.

Contrato aprobado (D-08):

`DELETE /products/:id` → respuesta `204` sin cuerpo (el PDF proponía `GET /products/:id/delete`; ver `ia/planes/decisions.md`).

## 5. Headers y autenticación

Todas las peticiones llevan:

`X-Jwt-Secret`

Get protegidos y delete:

`Authorization: Bearer <token>`

Create y update:

`token` en el body.

El PDF propone `NEXT_PUBLIC_JWT_SECRET`, que expone el secreto al navegador. Documenta este riesgo y no utilices secretos reales.

## 6. Calidad de interfaz

- Diseño limpio.
- Responsive.
- Formularios accesibles.
- Etiquetas claras.
- Validaciones visibles.
- Cliente HTTP centralizado.
- Tipos TypeScript.
- Manejo consistente de errores.
- Evitar dependencias innecesarias.

No utilizar mocks como datos reales en la entrega final.

## 7. Entregables

- Frontend ejecutable.
- `.env.example`.
- Instrucciones de instalación.
- Integración real con backend.
- Pruebas disponibles.
- Matriz de aceptación actualizada.

No marques un criterio como `VERIFIED` sin probar el flujo correspondiente con el backend integrado.
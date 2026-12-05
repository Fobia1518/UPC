# Uso de inteligencia artificial

## Objetivo

Esta carpeta documenta el uso de herramientas de IA durante el desarrollo de la prueba técnica Catálogo de Productos UPC.

## Herramientas

Completar con las herramientas realmente utilizadas:

- **OpenCode:** agente o entorno de coordinación y ejecución de tareas.
- **Modelos:** registrar nombre, proveedor e indicar si fueron locales o remotos.
- **ChatGPT:** análisis de requisitos, preparación de prompts y revisión técnica, si aplica.
- **Editor:** Visual Studio Code.

No afirmar que se utilizó una herramienta o modelo que no se haya usado.

## Organización

- `prompts/`: prompts utilizados con los agentes.
- `planes/`: arquitectura, decisiones, planes y reportes producidos durante el trabajo.
- `../docs/requirements-acceptance-checklist.md`: matriz de historias y criterios de aceptación.

## Supervisión humana

La IA se utiliza como apoyo, no como autoridad final.

El responsable del proyecto debe:

1. Revisar los requisitos contra el PDF original.
2. Aprobar arquitectura, contratos y cambios de alcance antes de implementarlos.
3. Revisar el código generado.
4. Ejecutar pruebas y verificar resultados.
5. Registrar qué sugerencias se aceptaron, modificaron o descartaron y por qué.
6. No marcar criterios como `VERIFIED` sin evidencia reproducible.

## Registro de decisiones de IA

Mantener un registro en `planes/ai-decisions.md` con:

- Fecha y tarea.
- Herramienta/modelo utilizado.
- Archivo o cambio generado.
- Qué se aceptó.
- Qué se modificó o descartó y por qué.
- Quién revisó y cómo se verificó.

## Seguridad

No incluir secretos reales, tokens, contraseñas personales ni datos sensibles en prompts, conversaciones o commits.

La prueba contiene decisiones inseguras para producción, como contraseñas en query strings y secretos JWT expuestos al navegador. Documentar los riesgos y no presentar esas decisiones como buenas prácticas de producción.

## Variables de entorno

El proyecto utiliza `.env.example` como plantilla de configuración.

Para desarrollo local:

1. Copiar `.env.example` a `.env`.
2. Ajustar los valores según el entorno.
3. No subir `.env` al repositorio.
4. Mantener `.env.example` actualizado cuando se agreguen variables nuevas.
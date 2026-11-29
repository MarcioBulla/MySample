# Validación de la interfaz

[Português do Brasil](../pt-BR/TESTING.md) · [English](../TESTING.md) · [Español (Argentina)](TESTING.md)

El 29/11/2026, las 12 pruebas pasaron en Chromium. Astro generó 114 páginas, 38 por idioma.

La suite Playwright usa Chromium y valida la salida estática de Astro. La comprobación automatizada de accesibilidad utiliza axe y las reglas A y AA de WCAG 2 y 2.1 en vistas representativas y un diálogo.

| Comprobación | Cobertura |
| --- | --- |
| Vista previa de Astro | Inicio, rutas, enlaces internos, fragmentos y diálogos |
| Idiomas | Cambio de idioma en la misma página con parámetros y fragmento conservados, también en móvil |
| Marca | Logotipo SVG e icono de pestaña en el espacio de trabajo, móvil y catálogo |
| Navegación | Barra lateral plegable, Guía en Espacio de trabajo, Configuración en el menú del perfil, filtros, búsqueda global y vistas de acceso |
| Diálogos | Escanear, Nuevo grupo y Nueva muestra, Escape, retorno de foco, opción privada inicial y grupo obligatorio |
| Diseño y tema | Móvil, tableta y escritorio, menú móvil y preferencia persistente de tema claro, oscuro o del sistema |
| Laboratorio | Proporciones de la etiqueta, área de superposición, galería de tres tubos y rotación en Label, vista de MCP y catálogo público vacío |
| Tabulator | Edición local, números decimales, gestión de filas y botones traducidos |
| Accesibilidad | Vistas representativas, un diálogo y modo oscuro |

## Reproducir

```sh
cd app
bun install --frozen-lockfile
CHROMIUM_PATH=/usr/bin/chromium MYSAMPLE_SCREENSHOTS=../docs/screenshots bun run test
```

Para usar el Chromium gestionado, ejecutá `bunx playwright install chromium` y omití `CHROMIUM_PATH`. Forgejo activa explícitamente el sandbox de Chromium. La [ejecución n.º 1](https://git.marciobulla.com/MarcioBulla/MySample/actions/runs/1) pasó en el commit `5b3b617` en 1 min 35 s. Los dispositivos físicos, las tecnologías de asistencia y los controles de acceso de producción requieren verificación propia.

## Capturas

- [Vista general](../screenshots/overview-desktop.png) y [tema oscuro](../screenshots/overview-dark.png)
- [Navegación móvil](../screenshots/navigation-mobile.png) y [lista en móvil](../screenshots/samples-mobile.png)
- [Diálogo Nueva muestra](../screenshots/new-sample-dialog.png) y [ficha científica](../screenshots/sample-record.png)
- [Cálculos](../screenshots/calculations.png)
- [Galería de Label](../screenshots/label.png)
- [Guía](../screenshots/guide.png) y [catálogo público](../screenshots/catalog.png)

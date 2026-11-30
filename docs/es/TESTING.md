# Validación de la interfaz

[Português do Brasil](../pt-BR/TESTING.md) · [English](../TESTING.md) · [Español (Argentina)](TESTING.md)

En la validación local más reciente, el 30/11/2026, pasaron la compilación de Astro, las 16 pruebas de navegador de Playwright y las 3 pruebas Python del actualizador de releases. Se generaron 117 páginas. Los archivos Quadlet pasaron una ejecución de prueba del generador. Una verificación visual de solo lectura confirmó que la pantalla de inicio de sesión y el catálogo público vacío respondieron con HTTP 200. La instancia local de Quadlet, compilada anteriormente, respondió con HTTP 200 en `/login`; esto verificó la imagen existente, no una imagen compilada desde el checkout actual. La firma del manifiesto publicado de v0.1.0 se verificó con la clave pública Ed25519 versionada en el repositorio. No se validaron una nueva compilación de la imagen del contenedor ni el despliegue en ColdLab. Tampoco se probó la impresión en una NIIMBOT D11-H física ni la recuperación de rollback durante una actualización activa.

En la validación anterior de la interfaz, el 29/11/2026, pasaron 12 pruebas de navegador y Astro generó 114 páginas, 38 por idioma. Playwright usó Chromium 158.0.8127.88, Node 26.13.1 y Bun 1.4.5. La comprobación automatizada de accesibilidad aplicó axe y las reglas A y AA de WCAG 2 y 2.1 en vistas representativas y un diálogo. La tabla siguiente registra la cobertura de aquella ejecución.

| Comprobación anterior | Resultado histórico |
| --- | --- |
| Vista previa de Astro | Inicio, rutas, enlaces internos, fragmentos y diálogos |
| Idiomas | Cambio de idioma en la misma página con parámetros y fragmento conservados, también en móvil |
| Marca | Logotipo SVG e icono de pestaña en el espacio de trabajo, móvil y catálogo |
| Navegación | Barra lateral plegable, Guía en Espacio de trabajo, Configuración en el menú del perfil, filtros, búsqueda global y vistas de acceso |
| Diálogos | Escanear, Nuevo grupo y Nueva muestra, Escape, retorno de foco, opción privada inicial y grupo obligatorio |
| Diseño y tema | Móvil, tableta y escritorio, menú móvil y preferencia persistente de tema claro, oscuro o del sistema |
| Laboratorio | Proporciones de la etiqueta, área de superposición, galería de tres tubos y rotación en Label, además del catálogo público vacío |
| Tabulator | Edición local, números decimales, gestión de filas y botones traducidos |
| Accesibilidad | Vistas representativas, un diálogo y modo oscuro |

## Reproducir

```sh
cd app
bun install --frozen-lockfile
CHROMIUM_PATH=/usr/bin/chromium MYSAMPLE_SCREENSHOTS=../docs/screenshots bun run test
```

Para usar el Chromium gestionado, ejecutá `bunx playwright install chromium` y omití `CHROMIUM_PATH`. La ejecución histórica n.º 1 del antiguo workflow de Forgejo pasó en el commit `5b3b617` en 1 min 35 s. Los dispositivos móviles físicos, las tecnologías de asistencia, el hardware, los controles de acceso de producción y la recuperación de rollback durante una actualización activa requieren verificación propia.

## Capturas

- [Vista general](../screenshots/overview-desktop.png) y [tema oscuro](../screenshots/overview-dark.png)
- [Navegación móvil](../screenshots/navigation-mobile.png) y [lista en móvil](../screenshots/samples-mobile.png)
- [Diálogo Nueva muestra](../screenshots/new-sample-dialog.png) y [ficha científica](../screenshots/sample-record.png)
- [Cálculos](../screenshots/calculations.png)
- [Galería de Label](../screenshots/label.png)
- [Guía](../screenshots/guide.png) y [catálogo público](../screenshots/catalog.png)

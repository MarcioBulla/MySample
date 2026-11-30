# Funciones

[Português do Brasil](../pt-BR/FEATURES.md) · [English](../FEATURES.md) · [Español (Argentina)](FEATURES.md)

Funciones disponibles en el checkout auditado. La impresión por Bluetooth tiene un flujo implementado y todavía necesita validación física.

[Trabajo en curso](WIP.md) · [Verificación](TESTING.md)

## Base y diseño de la aplicación

- Aplicación Astro unificada, componentes de interfaz y tokens de diseño compartidos, barra superior global con Escanear, Nuevo grupo y Nueva muestra, barra lateral plegable, diálogos y menús contextuales.
- Comportamiento en vistas de escritorio, tablet y celular, temas claro/oscuro/sistema, cambio de idioma y navegación en pt-BR, en y es-AR.
- Estados vacíos, foco por teclado y comportamiento de Escape, además de verificaciones automatizadas de accesibilidad en vistas representativas.

## Autenticación y autorización

- Alta inicial del primer administrador, inicio y cierre de sesión, sesiones persistentes en SQLite y protección de rutas mediante el servidor Node. La suite prueba el alta, el origen o token inválido, el inicio y cierre de sesión, las cookies y las redirecciones de rutas.

## Herramientas científicas y validación física

- Edición temporal de reactivos con Tabulator, gestión de filas e ingreso numérico según el idioma. El analizador de fórmulas calcula la masa molar. La modificación manual de la masa molar y el ajuste porcentual del lote calculan la masa del reactivo según la proporción estequiométrica y la pureza, sobre una base de 1 mol con pureza del 100 %. Los resultados no se guardan y no se pueden guardar planillas.
- Vista previa de etiquetas con tres perfiles nominales de tubos, rotación, ajuste de tamaño, texto editable, Data Matrix ECC 200 con el UID del dato de ejemplo, descarga en PDF y preferencias de impresión guardadas en el navegador.
- **Implementado, falta validar** — Conexión Bluetooth y envío a NIIMBOT D11-H. Las pruebas de navegador simulan el comportamiento del dispositivo. Validá la detección, el firmware, los errores de transporte, el ajuste y la alineación de impresión en una impresora física.

## Salida — Catálogo y operaciones

- Servicio local rootless con Podman, artefactos de release firmados para v0.1.0 y lógica automatizada para verificar releases y hacer rollback con datos de prueba. El release publicado y el checkout corresponden a revisiones distintas.

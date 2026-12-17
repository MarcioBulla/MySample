# Funciones

[Português do Brasil](../pt-BR/FEATURES.md) · [English](../FEATURES.md) · [Español (Argentina)](FEATURES.md)

Funciones disponibles en el checkout auditado. La impresión por Bluetooth tiene un flujo implementado y todavía necesita validación física.

[Trabajo en curso](WIP.md) · [Verificación](TESTING.md)

## Base y diseño de la aplicación

- Aplicación Astro unificada, componentes de interfaz y tokens de diseño compartidos, barra superior global con Escanear, Nuevo grupo y Nueva muestra, barra lateral plegable, diálogos y menús contextuales.
- Comportamiento en vistas de escritorio, tablet y celular, temas claro/oscuro/sistema, colores personalizables para temas claro/oscuro y negro OLED, cambio de idioma y navegación en pt-BR, en y es-AR. Los colores del tema y la zona horaria/fecha se guardan en cada navegador.
- Estados vacíos, foco por teclado y comportamiento de Escape, además de verificaciones automatizadas de accesibilidad en vistas representativas.

## Autenticación y autorización

- Alta inicial del primer administrador, sesiones persistentes en SQLite y protección de rutas mediante el servidor Node. Iniciá sesión con usuario y clave de acceso sin contraseña. También podés ingresar con usuario y contraseña cuando TOTP no está activado; cuando sí lo está, ese camino requiere un código TOTP vigente de seis dígitos. Antes de configurar cualquier factor, alcanza con usuario y contraseña. En Configuración → Cuenta se pueden registrar y eliminar claves de acceso, y administrar TOTP. Los cambios de contraseña se pueden autorizar con una clave de acceso registrada o, si TOTP está activado, con la contraseña actual y un código TOTP vigente. WebAuthn requiere HTTPS o localhost. Para registrar la primera clave de acceso, se necesita la contraseña actual; si TOTP está activado, también hace falta un código TOTP vigente. Las claves adicionales se pueden registrar con una firma de una clave de acceso existente o, si TOTP está activado, con la contraseña actual y un código TOTP vigente. Todos los registros requieren verificación WebAuthn del usuario. Para configurar TOTP, quien ya tiene una clave de acceso debe verificar con esa clave; quien no tiene una debe ingresar la contraseña actual. En ambos casos, hay que confirmar con un código vigente de seis dígitos. Eliminar una clave de acceso requiere la contraseña actual y, si TOTP está activado, un código TOTP vigente. TOTP se puede desactivar solo con la contraseña actual después de iniciar sesión; si es el único factor configurado y se pierde, no hay códigos de recuperación. Los datos de claves de acceso/TOTP se guardan en SQLite; el secreto TOTP se cifra con AES-256-GCM mediante una clave en un archivo del mismo volumen persistente de datos.

## Herramientas científicas y validación física

- Edición temporal de reactivos con Tabulator, gestión de filas e ingreso numérico según el idioma. Se priorizan las coincidencias exactas en el catálogo incluido y versionado en el código fuente; las demás búsquedas por nombre o fórmula cruzan PubChem y NCI/CADD. SQLite guarda datos de reactivos resueltos y cachés de consulta con vigencia configurable (7 días de forma predeterminada, ajustable en Configuración → PubChem). Las sugerencias solo se aplican después de seleccionarlas; las coincidencias basadas solo en la fórmula indican composición, no identidad química. El analizador de fórmulas calcula la masa molar. La modificación manual y el ajuste porcentual del lote calculan la masa del reactivo según la estequiometría y la pureza, sobre una base de 1 mol con pureza del 100 %. Los resultados calculados no se guardan y no se pueden guardar planillas.
- Vista previa de etiquetas con tres perfiles nominales de tubos, rotación, ajuste de tamaño, texto editable, Data Matrix ECC 200 con el UID del dato de ejemplo, descarga en PDF y preferencias de impresión guardadas en el navegador.
- **Implementado, falta validar** — Conexión Bluetooth y envío a NIIMBOT D11-H. Las pruebas de navegador simulan el comportamiento del dispositivo. Validá la detección, el firmware, los errores de transporte, el ajuste y la alineación de impresión en una impresora física.

## Fichas de muestra y operaciones

- Fichas y grupos de muestras autenticados. Los metadatos de las muestras y los identificadores de porciones se indexan en SQLite; los documentos de las fichas se guardan como MDX. Las fichas imprimibles incluyen un logo opcional guardado en el navegador y códigos QR con enlaces que requieren autenticación para abrir la ficha. La exportación a PDF se probó con registros que tenían 0, 2 y 24 porciones, un título largo y el logo; los códigos vectoriales se decodificaron digitalmente a 300 dpi. También se verificaron la persistencia después de recargar y los enlaces autenticados.
- Servicio local rootless con Podman, artefactos de release firmados para v0.1.0 y lógica automatizada para verificar releases y hacer rollback con datos de prueba. El release publicado y el checkout corresponden a revisiones distintas.

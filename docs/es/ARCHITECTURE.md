# Arquitectura de MySample

[Português do Brasil](../pt-BR/ARCHITECTURE.md) · [English](../ARCHITECTURE.md) · [Español (Argentina)](ARCHITECTURE.md)

**Estado** — Fases 0–1. El proyecto tiene un historial Git independiente. Dominio `mysample.marciobulla.com`. La aprobación visual de la interfaz precede al desarrollo de las funciones científicas.

## Exploración local

- Consultamos las guías de [Forgejo](https://docs.marciobulla.com/forgejo/), [Astro](https://docs.marciobulla.com/astro/), [Astro/Vue](https://docs.marciobulla.com/astro-vue/) y [Sites](https://docs.marciobulla.com/sites/) desde el entorno local. Contrastamos los manuales operativos, el informe de instalación, las recetas de las imágenes, el publicador y los workflows de ColdLab.
- Revisamos AutoBootWeb y su proyecto Astro/Vue relacionado. Serena identificó el límite de red y las funciones de cuenta y sesión en el servidor Node. Las vistas Vue sirven de referencia para el acceso y la seguridad. Antes de reutilizar la comprobación de mismo origen, cookies HttpOnly con alcance definido y Secure en producción, sesiones opacas con vencimiento, rotación y revocación, scrypt con límite de intentos y WebAuthn/TOTP, se evaluarán el acceso multiusuario y la gestión de proxy y origen. El archivo de cuenta única y el mapa en memoria requieren adaptación para el almacenamiento transaccional y los reinicios. La propuesta contempla middleware de Astro, endpoints tipados y permisos verificados en el servidor. Las credenciales y el código de dispositivos y MQTT quedan fuera del proyecto.
- La consulta conjunta de Forgejo, Astro y autenticación en el grafo Graphify de ColdLab no encontró nodos. El grafo contiene principalmente artefactos de documentación generada. Confirmamos los datos en los archivos del servicio y el código.
- `Label.zip` conserva el prototipo independiente Eppendorf Label Studio V2. Su vista horizontal, tres tamaños de etiquetas (12 × 22/30/40 mm), volúmenes de tubo (0,5/1,5/2 mL), superposición, margen y concepto de imagen ráster orientan Label. La producción seguirá la regla del UID físico. El ZIP original y los prototipos e historiales externos sirven de referencia.

## Aplicación y sistema visual

En la fase 1, Astro genera rutas estáticas. La interfaz usa TypeScript, componentes reutilizables de Astro, variables CSS y diálogos nativos. Astro y Bun siguen la base de ColdLab. Las variables CSS agrupan la paleta celeste y neutra, los estados, el espaciado, la tipografía, el foco y los temas claro y oscuro. Los controles nativos permiten usar el teclado. Tailwind añadiría un vocabulario de estilos en paralelo. Vue puede evaluarse para una isla interactiva con estado científico complejo.

La interfaz incluye navegación por grupos, el ejemplo ficticio privado Test/Sample01, un editor vacío, un espacio unificado de Label, un catálogo público vacío y vistas de acceso. La barra superior se conserva en todo el espacio de trabajo. La Guía incluye un diagrama SVG, MathML, tablas, ejemplos técnicos y código de ejemplo Mermaid. Los diagramas interactivos y las capturas anotadas podrán acompañar a los módulos cuando estén implementados.

Cálculos usa Tabulator para editar los reactivos de forma temporal. En Label se ven los controles de tamaño y rotación sobre una galería con etiquetas planas proporcionales y tubos giratorios de los tres perfiles nominales Eppendorf de `Label.zip`. La lista admite otros tipos de frasco en el futuro.

## Idiomas

El portugués de Brasil conserva las rutas originales. El inglés y el español de Argentina usan `/en/` y `/es/`. Astro genera las tres versiones a partir de los mismos componentes y catálogos de traducción. El selector de idioma conserva la página y el contexto de la URL. Cada cambio visible se realiza en los tres idiomas. El subagente de Codex `localization` se versiona en el proyecto y usa Luna con razonamiento medio.

## Etapas

| Fase | Alcance |
| --- | --- |
| 0 | Exploración local, sistema visual y arquitectura independiente |
| 1 | Navegación, formularios, vistas científicas y validación en navegador |
| 2 | Autenticación, autorización y persistencia |
| 3 | Grupos, muestras, editor científico y revisiones |
| 4 | Plantillas, hojas de cálculo y cálculos científicos |
| 5 | Label, impresión de etiquetas y escáner |
| 6 | Caracterizaciones, genealogía y archivos |
| 7 | Catálogo público y publicación explícita |
| 8 | Hermes y MCP |
| 9 | Despliegue en producción, copias de seguridad y recuperación |

## Opciones de backend

Evaluar un monolito modular Astro SSR con el adaptador Node. Los endpoints web y MCP deben compartir la política de autorización por registro. Comparar PostgreSQL para transacciones multiusuario concurrentes, SQLite para un uso sencillo en la estación de trabajo y MariaDB si un requisito operativo futuro lo justifica. Forgejo conserva el código y el historial de entregas. Nextcloud puede guardar copias de seguridad. Los datos y archivos científicos cuentan con almacenamiento propio.

El UID físico es un NanoID inmutable, generado criptográficamente, de 16 caracteres de `0123456789ABCDEFGHJKMNPQRSTVWXYZ`. La emisión y la unicidad se deben garantizar dentro de la transacción, con idempotencia al reintentar. Data Matrix codifica solo el UID. Cada porción física conservada por separado recibe identidad propia. Las caracterizaciones se crean a demanda y se vinculan a la muestra analizada. Se deben validar las relaciones de genealogía y evitar ciclos.

Evaluar versiones tipadas del editor y revisiones de solo adición, con autor, versión del esquema y fechas. Comparar un volumen privado y el almacenamiento de objetos. Guardar metadatos en SQL, verificar SHA-256, finalizar las subidas de forma atómica y autorizar las descargas. Garantizar consistencia entre las copias de SQL y de archivos y probar la recuperación aislada. El backend controla la publicación y revocación de archivos dependientes, registros derivados y datos de prueba. Las sugerencias de Hermes requieren aprobación humana. El MCP hereda los permisos de los registros.

## Investigación antes de elegir

- [Tiptap](https://tiptap.dev/docs/editor/getting-started/overview) ofrece un núcleo MIT y extensiones comerciales opcionales sobre [ProseMirror MIT](https://github.com/ueberdosis/tiptap/blob/main/packages/pm/THIRD_PARTY_LICENSES.md). Tiptap simplifica las extensiones. ProseMirror ofrece control directo del esquema y de las transacciones. Probar importación y exportación de Markdown, tablas, figuras, adjuntos, citas, código, ecuaciones y revisiones.
- [Univer](https://univer.ai/about/) ofrece celdas, fórmulas y recálculo en su núcleo Apache-2.0. Verificar los límites entre XLSX y Pro. JSON nativo y CSV pueden cubrir el flujo básico. [HyperFormula](https://handsontable.com/docs/hyperformula/guide/licensing) es un motor alternativo cuya licencia depende de la versión. Tabulator puede servir como tabla editable de reactivos con un motor separado. Validar precisión, unidades, dependencias, estequiometría fraccionaria y reproducibilidad.
- [NiimBlue](https://github.com/MultiMote/niimbluelib) es una opción para Web Bluetooth. Probar navegador, firmware, anchura y desplazamiento de la imagen ráster, etiquetas, orientación y fallos de transporte con la [NIIMBOT D11-H de 300 DPI](https://cdn-reichelt.de/documents/datenblatt/E910/NIIM_D11H-WS_ANL-EN.pdf).

## Forgejo y registro en ColdLab

Usar el Runner nativo existente con la cuenta `runner` y jobs OCI en Podman rootless. El endpoint de control está en loopback. Los jobs usan el acceso slirp4netns documentado en `10.0.2.2:13000`. Forgejo usa su propia cuenta rootless, PostgreSQL en una red privada y volúmenes persistentes. Pangolin usa Newt. El Runner usa almacenamiento ext4 de 32 GiB, límites de ejecución, cachés con nombre autorizadas y sandbox de Chromium. El socket y los secretos de publicación quedan fuera de los pasos de validación.

El workflow sigue los disparadores de push a `main` y ejecución manual de `sites-demo`. El checkout autenticado selecciona el SHA exacto. La imagen inmutable con Chromium pasó en el Runner existente con el sandbox activo.

El registro con ID `mysample` creó el host virtual para `mysample.marciobulla.com` en `127.0.0.1:18082`, preparó el directorio de versiones y aprovisionó los dos secretos del repositorio. El workflow valida cada push. Una ejecución manual aprobada en `main` con `publish=true` ejecuta las pruebas en navegador, empaqueta la salida con hashes y usa SSH restringido con clave propia y clave de host fijada. El publicador verifica la integridad y cambia el puntero de la versión de forma atómica. Consultá `/release.json` para confirmar la revisión. Un futuro servicio Astro SSR requiere Quadlet rootless revisado, volúmenes privados, control de estado, rollback y una ruta de Pangolin aprobada.

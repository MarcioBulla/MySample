# Trabajo en curso

[Português do Brasil](../pt-BR/WIP.md) · [English](../WIP.md) · [Español (Argentina)](WIP.md)

Implementaciones y validaciones pendientes en el checkout auditado. [Funciones](FEATURES.md).

| Estado | Significado |
| --- | --- |
| Implementado y validado | El código y la evidencia local observada o automatizada respaldan el alcance indicado. |
| Implementado, falta validar | Existe un flujo real de ejecución y todavía necesita la verificación indicada. |
| Implementado parcialmente | Funciona una parte del comportamiento previsto, con faltantes específicos. |
| Placeholder de interfaz | La pantalla o el control muestra un flujo sin su lógica operativa. |
| Planificado | El comportamiento forma parte del rumbo aprobado y todavía no tiene un flujo funcional. |
| Abandonado | Una línea de trabajo reemplazada quedó fuera del alcance activo. Git conserva su historial de desarrollo. |

Los prototipos anteriores de integración y de edición quedaron **abandonados**. Los dos entornos forman parte de la misma aplicación independiente. Consultá la [arquitectura](ARCHITECTURE.md), la [hoja de ruta](ROADMAP.md) y la [evidencia de verificación](TESTING.md).

## Base y diseño de la aplicación

- **Implementado parcialmente** — Input y Output comparten la aplicación y el servidor HTTP. El espacio autenticado usa datos de ejemplo y el catálogo todavía necesita el flujo de publicación.
- **Implementado parcialmente** — Los estados de carga y error funcionan en algunas interacciones, como el inicio de sesión y la consulta de versión. La Ayuda también muestra estados de ejemplo. Los estados de solicitud y recuperación científica requieren operaciones reales con datos.
- **Implementado parcialmente** — La búsqueda global filtra en el cliente una lista fija de rutas y datos de ejemplo. La búsqueda científica y la indexación que respeta los permisos están planificadas.
- **Implementado parcialmente** — La configuración permite guardar en el almacenamiento del navegador las preferencias de tema y etiquetas, y muestra información sobre las versiones en ejecución y publicadas. Varias opciones solo ofrecen vistas explicativas.
- **Implementado, falta validar** — Verificación manual más amplia de accesibilidad y de tecnologías de asistencia, incluso en dispositivos reales.

## Autenticación y autorización

- **Implementado parcialmente** — Se persiste una cuenta de administrador. Están planificados un rol de administrador para varias cuentas y un rol de usuario común con capacidades definidas.
- **Implementado parcialmente** — La autorización del backend verifica el acceso de la sesión a las páginas. Faltan políticas por registro, acción, grupo y rol, la gestión de permisos y usuarios, y la configuración de cuentas. Las pantallas de configuración de cuenta son explicativas.
- **Planificado** — Seleccionar componentes o patrones de autenticación de AutoBoot compatibles después de revisarlos. MySample no tiene integración en ejecución ni un almacén de cuentas compartido. Consultá la [arquitectura](ARCHITECTURE.md).

## Entrada — Grupos

- **Placeholder de interfaz** — Crear, editar y renombrar grupos. Los formularios muestran descripciones, selección de grupo padre y visibilidad. Las acciones para guardar están desactivadas y ninguno de esos campos se persiste ni se aplica.
- **Implementado parcialmente** — El listado de grupos y el filtrado local funcionan con el dato ficticio `Test`. La búsqueda y el filtrado entre grupos guardados siguen pendientes.
- **Planificado** — Persistir grupos anidados, mover muestras, configurar plantillas específicas para cada grupo y permitir su eliminación o archivo de forma segura. El único ejemplo predeterminado es el grupo Test, que se identifica explícitamente como ficticio.

## Entrada — Registros de muestras científicas

- **Placeholder de interfaz** — Crear y editar muestras. El formulario de creación exige elegir un grupo antes de habilitar los campos, pero el envío está desactivado y el backend no tiene un endpoint para validar grupos.
- **Planificado** — Los administradores podrán agregar nuevos registros de muestras científicas. Los usuarios comunes tendrán acceso de solo lectura a los registros que estén autorizados a consultar. Las reglas por rol para estas acciones todavía no están implementadas.
- **Placeholder de interfaz** — Los metadatos, el autor, la fecha, un código legible y el UID se muestran en un dato estático. No se asigna una identidad permanente y no hay gestión de autoría ni fechas.
- **Implementado parcialmente** — Filtrado local de datos de ejemplo y enlaces contextuales a cálculos, etiquetas, caracterizaciones y archivos. Siguen pendientes la búsqueda entre registros guardados y el contexto de registros reales.
- **Planificado** — Persistir la documentación y los metadatos científicos. Agregar identidad permanente transaccional, identidades independientes para duplicados, historial de revisiones y archivo.
- **Planificado** — Empezar con un índice de muestras en SQLite que contenga solo un subconjunto consultable de metadatos, como NanoID, nombre de la muestra y campos de búsqueda seleccionados. Mantener el índice separado de los registros científicos completos y sus adjuntos.

## Editor científico

- **Planificado** — Sugerir reformulaciones de las notas de muestras y porciones para que el autor las revise.
- **Planificado** — Traducir fichas automáticamente y conservar el texto original y la notación científica.
- **Implementado parcialmente** — La demostración genérica comienza con un área de texto vacía. El texto es temporal. La barra de formato y el diálogo de sección reutilizable muestran la interfaz prevista.
- **Placeholder de interfaz** — Acciones de la barra de herramientas para títulos, formato, tablas, ecuaciones, figuras, código y referencias. Los controles para adjuntar contenido científico y reutilizarlo no tienen una función para guardar ni subir archivos.
- **Planificado** — Texto enriquecido, compatibilidad con Markdown o exportación, formato funcional, tablas, ecuaciones matemáticas, fórmulas químicas, imágenes, figuras científicas, bloques de código, referencias y citas, enlaces internos, adjuntos científicos, bloques reutilizables, componentes científicos integrados, guardado automático y revisiones.

## Plantillas y secciones reutilizables

- **Placeholder de interfaz** — Se muestran una plantilla genérica de muestra y categorías adicionales. Los diálogos de configuración e inserción de plantillas tienen desactivadas las acciones para guardar, duplicar o insertar.
- **Planificado** — Guardar plantillas y secciones reutilizables, validar su estructura y aplicarlas explícitamente. Un registro genérico empieza vacío y las secciones opcionales se agregan a pedido.

## Herramientas científicas y validación física

- **Implementado parcialmente** — La calculadora de reactivos analiza fórmulas químicas para obtener la masa molar. La modificación manual de la masa molar y el ajuste porcentual del lote calculan la masa del reactivo según la proporción estequiométrica y la pureza, sobre una base de 1 mol con pureza del 100 %. Los resultados no se guardan y no se pueden guardar planillas.
- **Planificado** — Ampliar los cálculos con unidades científicas y una evaluación más general de fórmulas, reutilizar la planilla de la Calculadora en plantillas de fichas de muestra.
- **Implementado, falta validar** — La etiqueta impresa se ajustó al tubo Eppendorf de 1,5 mL. Validar otros tamaños, alineación, detección, firmware y errores de transporte en la NIIMBOT D11-H.
- **Placeholder de interfaz** — Escanear abre el diálogo de cámara/archivo/UID. Los controles de cámara y archivo están desactivados y la consulta del UID no tiene backend.
- **Placeholder de interfaz** — Pantallas de caracterización, muestras derivadas y archivos científicos. La creación, la validación de relaciones y el acceso a archivos dependen de la persistencia científica.

## Salida — Catálogo y operaciones

- **Placeholder de interfaz** — Ruta del catálogo, listado vacío, controles de búsqueda y filtros desactivados y vista previa genérica de registro sin identificadores privados de datos de ejemplo. Hoy no se publica contenido científico autorizado.
- **Planificado** — Publicación y revocación explícitas, búsqueda autorizada, presentación real de registros y descargas. Usar el mismo backend, base de datos, almacenamiento y política de permisos que Entrada.
- **Implementado, falta validar** — Actualización y rollback firmados de punta a punta en el host previsto, incluidos el respaldo y la recuperación del estado.
- **Planificado** — Despliegue aprobado en ColdLab y habilitación de HTTPS.

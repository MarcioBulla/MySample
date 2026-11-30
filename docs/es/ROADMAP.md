# Hoja de ruta de desarrollo

[Português do Brasil](../pt-BR/ROADMAP.md) · [English](../ROADMAP.md) · [Español (Argentina)](ROADMAP.md)

Cada fase requiere la aprobación del investigador. Las listas de [funciones](FEATURES.md) y de [trabajo en curso](WIP.md) describen el estado actual y las tareas pendientes.

| Secuencia | Alcance | Evidencia de aceptación |
| --- | --- | --- |
| 1. Identidad y acceso | Agregar roles de administración y usuario común, gestión de cuentas y una política común de backend. Evaluar la reutilización selectiva de código o patrones de AutoBoot. | Pruebas de operaciones permitidas y denegadas, ciclo de vida de cuentas, revocación de sesiones y recuperación. |
| 2. Datos científicos | Incorporar el esquema y las API para grupos y muestras privadas, metadatos, identidades, traslados y archivo. Cuando los ejemplos estén habilitados, incluir solo el grupo ficticio Test. | Alta, edición, traslado y archivo autorizados, emisión transaccional de UID, persistencia tras reiniciar y pruebas de copia y restauración. |
| 3. Editor y contenido reutilizable | Mantener limpio el editor genérico. Agregar por etapas bloques opcionales, plantillas, adjuntos, guardado automático, revisiones, caracterizaciones y genealogía. | Pruebas de edición y restauración, integridad y acceso de adjuntos y genealogía sin ciclos. |
| 4. Herramientas científicas | Agregar fórmulas y unidades verificadas, decodificación en el escáner y consulta por UID. Validar dimensiones y comportamiento en una D11-H física. | Casos de cálculo con resultados esperados, lectura por cámara e imagen de etiquetas conocidas y mediciones de impresiones reales. |
| 5. Catálogo | Agregar publicación explícita, proyecciones aprobadas, búsqueda y descargas autorizadas. Gestionar fichas dependientes y revocaciones. | Pruebas del navegador y del backend confirman que los datos privados siguen protegidos y que se pueden encontrar y retirar las fichas aprobadas. |
| 6. Operación | Revisar actualizaciones firmadas, copia y recuperación del estado y el cambio autorizado de ruta HTTPS en ColdLab. | Restauración y reversión aisladas, verificaciones HTTP locales y HTTPS, y aprobación del investigador antes de cambiar la ruta. |

[Arquitectura](ARCHITECTURE.md) · [Verificación](TESTING.md)

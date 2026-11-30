# Arquitectura de MySample

[Português do Brasil](../pt-BR/ARCHITECTURE.md) · [English](../ARCHITECTURE.md) · [Español (Argentina)](ARCHITECTURE.md)

## Implementación actual

MySample es una aplicación Astro con dos entornos. **Input** es el espacio de trabajo autenticado para fichas científicas. Las pantallas de grupos, muestras y edición usan el ejemplo ficticio `Test / Sample01`. **Output** es el catálogo de información científica autorizada. Hoy muestra un catálogo vacío y una vista previa genérica sin identificadores del ejemplo. Los dos entornos comparten el build, los componentes, las rutas por idioma y el servidor HTTP Node.

```mermaid
flowchart LR
  AstroBuild["Astro static build"] --> Node["Node HTTP server"]
  Browser --> Node
  Node --> Input["Input workspace"]
  Node --> Output["Output catalog shell"]
  Node --> Auth["Authentication and session gate"]
  Auth --> SQLite["auth.sqlite"]
```

| Capa | Comportamiento actual y código |
| --- | --- |
| Interfaz | Astro genera HTML estático en tres idiomas. Los componentes, CSS y scripts son compartidos. Node sirve el build y controla el acceso a las rutas. [Configuración Astro](../../app/astro.config.mjs) · [Diseño](../../app/src/layouts/Shell.astro) · [Idiomas](../../app/src/i18n.ts) |
| HTTP | La API tiene `GET /api/auth/status`, `POST /api/auth/setup`, `POST /api/auth/login` y `POST /api/auth/logout`. El inicio de sesión, el catálogo, la vista previa y ciertos recursos estáticos son accesibles sin sesión. El servidor exige una sesión para las demás páginas. `/release.json` es un artefacto del build. La vista previa estática de Astro no aplica el control de Node. [Servidor](../../app/server/index.mjs) |
| Identidad | SQLite en modo WAL tiene `administrator` (una cuenta con nombre, salt y hash de contraseña) y `sessions` (hash del token y vencimiento). Un token en archivo crea la primera cuenta. Las contraseñas usan scrypt. Las cookies usan HttpOnly, SameSite=Strict y Secure en HTTPS. Las solicitudes POST de autenticación verifican origen, host y JSON. El alta inicial y el inicio de sesión tienen límites de intentos por proceso. [Autenticación](../../app/server/auth.mjs) |
| Datos científicos | Las pantallas usan ejemplos estáticos y estado en memoria. El navegador guarda tema, barra lateral y preferencias de etiquetas y rollos. El esquema científico, los permisos por registro, las revisiones, los archivos y la publicación están planificados. [Ejemplos](../../app/src/routes.ts) · [Vista previa del editor](../../app/src/components/SampleRecord.astro) |
| Operación | El Quadlet de Podman rootless mapea `127.0.0.1:18085` al puerto `8080` del contenedor y monta `mysample-state` en `/data`. Las versiones de GitHub proporcionan manifiestos firmados. El despliegue y el cambio de ruta HTTPS en ColdLab requieren aprobación. [Guía Quadlet](QUADLET.md) |

## Compatibilidad con AutoBoot

En el checkout contiguo AutoBootWeb en `17eb796`, `server.mjs` implementa la configuración inicial, el inicio de sesión y las sesiones, y `deploy/autobootweb-auth.container` ejecuta su API. AutoBoot guarda una cuenta de administración en un JSON privado y mantiene las sesiones en memoria. MySample usa SQLite para la cuenta y los hashes de tokens de sesión. Los campos, las cookies y el despliegue difieren. El ciclo del token inicial, scrypt y la política de cookies ofrecen patrones reutilizables previa adaptación. Adoptar los flujos de TOTP y passkeys requeriría revisar el vínculo de identidad, el almacenamiento de credenciales, el origen y la recuperación. Las aplicaciones mantienen cuentas, credenciales y sesiones independientes.

## Arquitectura prevista

Input y Output comparten backend, base científica, almacenamiento privado de archivos, identidad y política de autorización. Input crea y organiza registros. Una decisión de publicación en el backend habilita la presentación correspondiente en Output. Aplicá permisos por grupo y rol en cada operación sobre registros, revisiones y archivos, con acceso denegado por defecto. Excluí los ejemplos de la publicación y revocá también el acceso al contenido dependiente.

La ficha genérica comienza con lo mínimo y suma secciones según la necesidad. Separá los códigos legibles de los UID físicos inmutables. Emití UID únicos de 16 caracteres Crockford Base32 dentro de una transacción, conservá la identidad en ediciones y emití una nueva para duplicados o porciones físicas separadas. El Data Matrix contiene solo el UID. Vinculá las caracterizaciones con la muestra de origen e impedí ciclos en la genealogía. La selección de base científica y almacenamiento de adjuntos depende de los requisitos de concurrencia, copia y recuperación.

[Funciones](FEATURES.md) · [Trabajo en curso](WIP.md) · [Hoja de ruta](ROADMAP.md) · [Verificación](TESTING.md)

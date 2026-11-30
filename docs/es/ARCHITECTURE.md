# Arquitectura de MySample

[Português do Brasil](../pt-BR/ARCHITECTURE.md) · [English](../ARCHITECTURE.md) · [Español (Argentina)](ARCHITECTURE.md)

## Implementación actual

MySample es una aplicación Astro con dos entornos. **Input** es el espacio de trabajo autenticado para fichas científicas. Las pantallas de grupos, muestras y edición usan el ejemplo ficticio `Test / Sample01`. **Output** es el catálogo de información científica autorizada. Hoy muestra un catálogo vacío y una vista previa genérica sin identificadores del ejemplo. Los dos entornos comparten el build, los componentes, las rutas por idioma y el servidor HTTP Node. El acceso externo desde el navegador está previsto mediante HTTPS a través del proxy inverso existente, que reenviará las solicitudes al listener HTTP local de Node por loopback. La ruta HTTPS todavía está pendiente de aprobación para el despliegue.

```mermaid
flowchart LR
  subgraph Clients["Client devices"]
    direction TB
    Browser(["Browser"])
    Printer(["NIIMBOT D11-H<br/>Bluetooth printer<br/>physical validation pending"])
    Browser <-->|"Web Bluetooth"| Printer
  end

  Proxy(["External HTTPS proxy"])

  subgraph App["MySample · Astro application"]
    direction LR
    Node["Node HTTP listener<br/>loopback"]
    Session{"Administrator session?"}
    SignIn(["Sign-in and setup"])
    Input["Input · private workspace<br/>fictional sample records"]
    Output["Output · public catalog<br/>empty catalog<br/>generic preview"]

    Node --> Session
    Session -->|Valid| Input
    Session -->|Missing| SignIn
    Node --> Output
  end

  SQLite[("SQLite<br/>Current: admin + sessions<br/>Planned index:<br/>NanoID · name · search<br/>fields")]
  Browser -->|"HTTPS"| Proxy
  Proxy -->|"HTTP · loopback"| Node
  Node <-->|"account/session state"| SQLite

  classDef browser fill:#e0f2fe,stroke:#0284c7,color:#082f49,stroke-width:2px;
  classDef application fill:#ede9fc,stroke:#7c3aed,color:#2e1065,stroke-width:2px;
  classDef authentication fill:#fef3c7,stroke:#d97706,color:#451a03,stroke-width:2px;
  classDef environment fill:#dcfce7,stroke:#16a34a,color:#052e16,stroke-width:2px;
  classDef storage fill:#ffedd5,stroke:#ea5808,color:#431407,stroke-width:2px;
  classDef hardware fill:#f1f5f9,stroke:#475569,color:#0f172a,stroke-width:2px;

  class Browser browser;
  classDef proxy fill:#f1f5f9,stroke:#64748b,color:#0f172a,stroke-width:2px,stroke-dasharray:5 5;
  class Proxy proxy;
  class Node application;
  class SignIn,Session authentication;
  class Input,Output environment;
  class SQLite storage;
  class Printer hardware;
  style Clients fill:transparent,stroke:#64748b,stroke-width:2px;
  style App fill:transparent,stroke:#64748b,stroke-width:2px;
```

| Capa | Comportamiento actual y código |
| --- | --- |
| Interfaz | Astro genera HTML estático en tres idiomas. Los componentes, CSS y scripts son compartidos. Node sirve el build y controla el acceso a las rutas. [Configuración Astro](../../app/astro.config.mjs) · [Diseño](../../app/src/layouts/Shell.astro) · [Idiomas](../../app/src/i18n.ts) |
| HTTP | La API tiene `GET /api/auth/status`, `POST /api/auth/setup`, `POST /api/auth/login` y `POST /api/auth/logout`. El inicio de sesión, el catálogo, la vista previa y ciertos recursos estáticos son accesibles sin sesión. El servidor exige una sesión para las demás páginas. `/release.json` es un artefacto del build. La vista previa estática de Astro no aplica el control de Node. [Servidor](../../app/server/index.mjs) |
| Identidad | SQLite en modo WAL tiene `administrator` (una cuenta con nombre, salt y hash de contraseña) y `sessions` (hash del token y vencimiento). Un token en archivo crea la primera cuenta. Las contraseñas usan scrypt. Las cookies usan HttpOnly, SameSite=Strict y Secure en HTTPS. Las solicitudes POST de autenticación verifican origen, host y JSON. El alta inicial y el inicio de sesión tienen límites de intentos por proceso. [Autenticación](../../app/server/auth.mjs) |
| Datos científicos | Las pantallas usan ejemplos estáticos y estado en memoria. El navegador guarda tema, barra lateral y preferencias de etiquetas y rollos. El esquema científico, los permisos por registro, las revisiones, los archivos y la publicación están planificados. [Ejemplos](../../app/src/routes.ts) · [Vista previa del editor](../../app/src/components/SampleRecord.astro) |
| Operación | El Quadlet de Podman rootless mapea el listener HTTP local de Node en `127.0.0.1:18085` al puerto `8080` del contenedor y monta `mysample-state` en `/data`. El acceso local desde el navegador usa HTTP. Después de la aprobación, el proxy inverso existente recibirá HTTPS del navegador y reenviará la solicitud por HTTP al listener de loopback. El despliegue en ColdLab y la ruta del proxy todavía requieren aprobación. Las versiones de GitHub proporcionan manifiestos firmados. [Guía Quadlet](QUADLET.md) |

## Compatibilidad con AutoBoot

En el checkout contiguo AutoBootWeb en `17eb796`, `server.mjs` implementa la configuración inicial, el inicio de sesión y las sesiones, y `deploy/autobootweb-auth.container` ejecuta su API. AutoBoot guarda una cuenta de administración en un JSON privado y mantiene las sesiones en memoria. MySample usa SQLite para la cuenta y los hashes de tokens de sesión. Los campos, las cookies y el despliegue difieren. El ciclo del token inicial, scrypt y la política de cookies ofrecen patrones reutilizables previa adaptación. Adoptar los flujos de TOTP y passkeys requeriría revisar el vínculo de identidad, el almacenamiento de credenciales, el origen y la recuperación. Las aplicaciones mantienen cuentas, credenciales y sesiones independientes.

## Arquitectura prevista

Input y Output comparten backend, base científica, almacenamiento privado de archivos, identidad y política de autorización. Input crea y organiza registros. Una decisión de publicación en el backend habilita la presentación correspondiente en Output. Aplicá permisos por grupo y rol en cada operación sobre registros, revisiones y archivos, con acceso denegado por defecto. Excluí los ejemplos de la publicación y revocá también el acceso al contenido dependiente.

En la arquitectura prevista, los administradores podrán agregar nuevos registros científicos de muestras. Los usuarios comunes tendrán acceso de solo lectura a los registros que estén autorizados a consultar. Estos permisos por rol todavía no están implementados.

El primer paso de persistencia planificado es un índice de muestras en SQLite con solo un subconjunto consultable de metadatos, como NanoID, nombre y campos seleccionados para búsqueda. Mantené este índice separado del registro científico completo y sus adjuntos. Este índice todavía no forma parte de la implementación actual.

La ficha genérica comienza con lo mínimo y suma secciones según la necesidad. Separá los códigos legibles de los UID físicos inmutables. Emití UID únicos de 16 caracteres Crockford Base32 dentro de una transacción, conservá la identidad en ediciones y emití una nueva para duplicados o porciones físicas separadas. El Data Matrix contiene solo el UID. Vinculá las caracterizaciones con la muestra de origen e impedí ciclos en la genealogía. La selección de base científica y almacenamiento de adjuntos depende de los requisitos de concurrencia, copia y recuperación.

[Funciones](FEATURES.md) · [Trabajo en curso](WIP.md) · [Hoja de ruta](ROADMAP.md) · [Verificación](TESTING.md)

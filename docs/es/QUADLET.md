# Despliegue con Quadlet

[Português do Brasil](../pt-BR/QUADLET.md) · [English](../QUADLET.md) · [Español (Argentina)](QUADLET.md)

**Estado:** el paquete Quadlet local está disponible; la migración a ColdLab sigue pendiente. Esta guía describe el instalador del checkout y los límites de un cambio de ruta futuro.

## Estructura actual del paquete

- El paquete se ejecuta sin privilegios de root con el administrador systemd del usuario, usando un pod de Podman llamado `mysample` y un contenedor llamado `mysample-web`.
- El contenedor se publica solo en `127.0.0.1:18085`. Confirmá que ese puerto esté disponible en ColdLab antes de un cambio de ruta autorizado. El servicio compartido Nginx Sites ya usa el puerto `18082`; mantené esa ruta sin cambios hasta entonces.
- Web Bluetooth requiere un contexto seguro en el navegador. Un cambio de ruta autorizado más adelante podrá dirigir el proxy HTTPS existente al servicio en loopback. La migración a ColdLab y el cambio del proxy siguen pendientes.

## Comandos locales

Ejecutá estos comandos desde el checkout de MySample como la cuenta sin privilegios del servicio:

```sh
./mysample install
./mysample rollback
./mysample status
./mysample logs
./mysample stop
```

Si MySample ya estaba instalado con un puerto anterior en el host, ejecutá `./mysample stop` antes de `./mysample install`. Esto detiene el pod existente para que Podman pueda recrearlo con el mapeo de puertos actualizado.

`install` exige un checkout sin cambios rastreados. Archiva y construye la revisión Git del checkout antes de reiniciar el servicio, guarda la imagen actual para el rollback, instala los archivos Quadlet en `${XDG_CONFIG_HOME:-$HOME/.config}/containers/systemd`, recarga el administrador systemd del usuario y reinicia `mysample-web.service`. Los archivos sin seguimiento no se incluyen en la imagen. `rollback` restaura la imagen guardada y reinicia el servicio. `status`, `logs` y `stop` consultan o controlan las unidades del usuario.

Después de instalar, verificá el servicio local y la revisión que está sirviendo:

```sh
curl -fsS http://127.0.0.1:18085/release.json
```

El campo JSON `commit` debería coincidir con la revisión Git usada para construir la imagen.

## Autenticación

En el primer arranque, el backend genera un token privado de bootstrap de administrador, válido para un solo uso, en `/data/bootstrap-token`. Desde la cuenta sin privilegios del servicio, consultalo con el comando auxiliar del paquete y usalo en la interfaz para crear la primera cuenta de administrador:

```sh
./mysample bootstrap-token
```

El comando directo equivalente dentro del contenedor es:

```sh
podman exec mysample-web cat /data/bootstrap-token
```

El token se elimina después de usarlo. Las contraseñas de las cuentas se guardan como hashes scrypt. Las sesiones de inicio de sesión se almacenan en SQLite en el volumen persistente `mysample-state`. Las páginas privadas requieren autenticación; el catálogo sigue siendo público. La interfaz permite iniciar y cerrar sesión. Esta etapa no incluye passkeys ni TOTP.

## Releases firmados

El repositorio público de GitHub aloja el código de MySample. El release firmado [v0.1.0](https://github.com/MarcioBulla/MySample/releases/tag/v0.1.0) se publicó el 30/11/2026 para el commit `ef864b9`. Sus recursos incluyen la clave pública Ed25519, el manifiesto de actualización firmado y su firma separada. El workflow manual en `.github/workflows/release.yaml` publica únicamente cuando se activa explícitamente la entrada `publish`; el valor predeterminado es `false`. El workflow usa el entorno `mysample-releases`, con la clave privada de firma en `MYSAMPLE_RELEASE_PRIVATE_KEY` y la clave pública correspondiente en `MYSAMPLE_RELEASE_PUBLIC_KEY`. Se verificó que la imagen v0.1.0 de GHCR se pudiera descargar públicamente antes de publicar el release.

El host conserva su propio archivo de clave pública de confianza. Fijá y revisá esa clave PEM de forma independiente antes de usar un release; no obtengas el material de confianza del mismo release que vas a verificar. Desde el checkout de MySample, comprobá una etiqueta y después aplicala explícitamente:

```sh
./mysample check-update v0.1.0 --public-key /abs/file.pem
./mysample update v0.1.0 --public-key /abs/file.pem
```

`check-update` verifica la firma del release y el digest de la imagen sin aplicar la actualización. `update` vuelve a verificar ambos, guarda la imagen actual para poder volver atrás, instala la imagen de la etiqueta y reinicia el servicio; después comprueba su estado. Si falla la validación de salud, restaura la imagen guardada y recupera el servicio anterior. Revisá la etiqueta y la clave antes de ejecutar cualquiera de los comandos. Estos comandos no hacen un deploy automático en ColdLab y no hay un proceso de actualización automática.

## Revisión antes de instalar

Revisá el diff de Git antes de instalar. GitHub es el repositorio de origen del proyecto. La instalación local con Quadlet y el despliegue en ColdLab son pasos independientes. Conservá el historial Git propio de MySample.

La migración a ColdLab es una etapa separada y pendiente. Antes de un cambio de ruta autorizado, confirmá que `127.0.0.1:18085` esté disponible y validá el recorrido por el proxy HTTPS. Para volver a la imagen anterior, ejecutá `./mysample rollback`. Si el cambio de ruta ya fue autorizado y hace falta revertirlo, apuntá la ruta existente de nuevo al servicio Sites en `127.0.0.1:18082`. No cambies ninguna ruta antes de esa revisión y aprobación.

# Despliegue con Quadlet

[Português do Brasil](../pt-BR/QUADLET.md) · [English](../QUADLET.md) · [Español (Argentina)](QUADLET.md)

**Estado:** el paquete Quadlet local está disponible; la migración a ColdLab sigue pendiente. Esta guía describe el instalador del checkout y los límites de un cambio de ruta futuro.

## Estructura actual del paquete

- El paquete se ejecuta sin privilegios de root con el administrador systemd del usuario, usando un pod de Podman llamado `mysample` y un contenedor llamado `mysample-web`.
- El contenedor se publica solo en `127.0.0.1:18084`. Confirmá que ese puerto esté disponible en ColdLab antes de un cambio de ruta autorizado. El servicio compartido Nginx Sites ya usa el puerto `18082`; mantené esa ruta sin cambios hasta entonces.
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

`install` exige un checkout sin cambios rastreados. Archiva y construye la revisión Git del checkout antes de reiniciar el servicio, guarda la imagen actual para el rollback, instala los archivos Quadlet en `${XDG_CONFIG_HOME:-$HOME/.config}/containers/systemd`, recarga el administrador systemd del usuario y reinicia `mysample-web.service`. Los archivos sin seguimiento no se incluyen en la imagen. `rollback` restaura la imagen guardada y reinicia el servicio. `status`, `logs` y `stop` consultan o controlan las unidades del usuario.

Después de instalar, verificá el servicio local y la revisión que está sirviendo:

```sh
curl -fsS http://127.0.0.1:18084/release.json
```

El campo JSON `commit` debería coincidir con la revisión Git usada para construir la imagen.

## Releases firmados

El repositorio público de GitHub está vacío por ahora y solo es un origen opcional de código. El workflow manual en `.github/workflows/release.yaml` publica un release únicamente cuando se activa explícitamente la entrada `publish`; el valor predeterminado es `false`. La publicación usa el entorno `mysample-releases`: la clave privada PEM Ed25519 se guarda en el secret `MYSAMPLE_RELEASE_PRIVATE_KEY`, y la clave pública PEM correspondiente, en la variable `MYSAMPLE_RELEASE_PUBLIC_KEY`. Las imágenes de GHCR son públicas.

El host conserva su propio archivo de clave pública de confianza. Fijá y revisá esa clave PEM de forma independiente antes de usar un release; no obtengas el material de confianza del mismo release que vas a verificar. Desde el checkout de MySample, comprobá una etiqueta y después aplicala explícitamente:

```sh
./mysample check-update v0.1.0 --public-key /abs/file.pem
./mysample update v0.1.0 --public-key /abs/file.pem
```

`check-update` verifica la firma del release y el digest de la imagen sin aplicar la actualización. `update` vuelve a verificar ambos, guarda la imagen actual para poder volver atrás, instala la imagen de la etiqueta y reinicia el servicio; después comprueba su estado. Si falla la validación de salud, restaura la imagen guardada y recupera el servicio anterior. Revisá la etiqueta y la clave antes de ejecutar cualquiera de los comandos. Estos comandos no hacen un deploy automático en ColdLab y no hay un proceso de actualización automática.

## Revisión antes de instalar

Revisá el diff de Git antes de instalar. Forgejo es un origen de código opcional; la instalación local con Quadlet y la entrega estática existente mediante Forgejo son caminos independientes. Conservá el historial Git propio de MySample.

La migración a ColdLab es una etapa separada y pendiente. Antes de un cambio de ruta autorizado, confirmá que `127.0.0.1:18084` esté disponible y validá el recorrido por el proxy HTTPS. Para volver a la imagen anterior, ejecutá `./mysample rollback`. Si el cambio de ruta ya fue autorizado y hace falta revertirlo, apuntá la ruta existente de nuevo al servicio Sites en `127.0.0.1:18082`. No cambies ninguna ruta antes de esa revisión y aprobación.

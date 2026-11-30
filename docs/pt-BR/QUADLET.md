# Implantação com Quadlet

[Português do Brasil](QUADLET.md) · [English](../QUADLET.md) · [Español (Argentina)](../es/QUADLET.md)

**Status:** o pacote local Quadlet está disponível; a migração para o ColdLab continua pendente. Este guia descreve o instalador do checkout e os limites de um cutover futuro.

## Estrutura atual do pacote

- O pacote executa sem privilégios de root no gerenciador systemd do usuário, com um pod Podman chamado `mysample` e um contêiner chamado `mysample-web`.
- O contêiner é publicado somente em `127.0.0.1:18084`. Confirme se essa porta está disponível no ColdLab antes de um cutover futuro autorizado. A porta `18082` já é usada pelo serviço compartilhado Nginx Sites; mantenha essa rota sem alterações até lá.
- O Web Bluetooth exige um contexto seguro no navegador. Um cutover futuro autorizado poderá direcionar o proxy HTTPS existente ao serviço no loopback. A migração para o ColdLab e a mudança do proxy continuam pendentes.

## Comandos locais

Execute estes comandos no checkout do MySample como a conta rootless do serviço:

```sh
./mysample install
./mysample rollback
./mysample status
./mysample logs
./mysample stop
```

`install` exige um checkout sem alterações rastreadas. O comando arquiva e constrói a revisão Git do checkout antes de reiniciar o serviço, salva a imagem atual para rollback, instala os arquivos Quadlet em `${XDG_CONFIG_HOME:-$HOME/.config}/containers/systemd`, recarrega o gerenciador systemd do usuário e reinicia `mysample-web.service`. Arquivos não rastreados não entram na imagem. `rollback` restaura a imagem salva e reinicia o serviço. `status`, `logs` e `stop` consultam ou controlam as unidades do usuário.

Depois da instalação, confira o serviço local e a revisão que ele está servindo:

```sh
curl -fsS http://127.0.0.1:18084/release.json
```

O campo JSON `commit` deve corresponder à revisão Git usada na imagem.

## Revisão antes da instalação

Revise o diff do Git antes da instalação. Forgejo é uma origem de código opcional; a instalação Quadlet local e a entrega estática atual via Forgejo são caminhos independentes. Preserve o histórico Git independente do MySample.

A migração para o ColdLab é uma etapa separada e pendente. Antes de um cutover autorizado, confirme a disponibilidade de `127.0.0.1:18084` e valide o caminho pelo proxy HTTPS. Para reverter a imagem, execute `./mysample rollback`. Se o cutover já tiver sido autorizado e for necessário reverter a rota pública, direcione a rota existente de volta ao serviço Sites em `127.0.0.1:18082`. Não altere nenhuma das rotas antes dessa revisão e aprovação.

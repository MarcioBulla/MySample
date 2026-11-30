# Implantação com Quadlet

[Português do Brasil](QUADLET.md) · [English](../QUADLET.md) · [Español (Argentina)](../es/QUADLET.md)

**Status:** o pacote local Quadlet está disponível; a migração para o ColdLab continua pendente. Este guia descreve o instalador do checkout e os limites de um cutover futuro.

## Estrutura atual do pacote

- O pacote executa sem privilégios de root no gerenciador systemd do usuário, com um pod Podman chamado `mysample` e um contêiner chamado `mysample-web`.
- O contêiner é publicado somente em `127.0.0.1:18085`. Confirme se essa porta está disponível no ColdLab antes de um cutover futuro autorizado. A porta `18082` já é usada pelo serviço compartilhado Nginx Sites; mantenha essa rota sem alterações até lá.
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

Se o MySample já estiver instalado com uma porta anterior no host, execute `./mysample stop` antes de `./mysample install`. Isso interrompe o pod existente para que o Podman possa recriá-lo com o mapeamento de porta atualizado.

`install` exige um checkout sem alterações rastreadas. O comando arquiva e constrói a revisão Git do checkout antes de reiniciar o serviço, salva a imagem atual para rollback, instala os arquivos Quadlet em `${XDG_CONFIG_HOME:-$HOME/.config}/containers/systemd`, recarrega o gerenciador systemd do usuário e reinicia `mysample-web.service`. Arquivos não rastreados não entram na imagem. `rollback` restaura a imagem salva e reinicia o serviço. `status`, `logs` e `stop` consultam ou controlam as unidades do usuário.

Depois da instalação, confira o serviço local e a revisão que ele está servindo:

```sh
curl -fsS http://127.0.0.1:18085/release.json
```

O campo JSON `commit` deve corresponder à revisão Git usada na imagem.

## Autenticação

Na primeira inicialização, o backend gera um token privado de bootstrap do administrador, válido para um único uso, em `/data/bootstrap-token`. Como a conta rootless do serviço, leia-o com o comando auxiliar do pacote e use-o na interface para criar a primeira conta de administrador:

```sh
./mysample bootstrap-token
```

O comando direto equivalente no contêiner é:

```sh
podman exec mysample-web cat /data/bootstrap-token
```

O token é removido após o uso. As senhas do administrador são armazenadas como hashes scrypt. As sessões de login ficam em SQLite no volume persistente `mysample-state`. As páginas privadas exigem autenticação; o catálogo continua público. A interface oferece login e logout. Passkeys e TOTP não fazem parte desta etapa.

## Releases assinados

O repositório público do GitHub hospeda o código do MySample. A release assinada [v0.1.0](https://github.com/MarcioBulla/MySample/releases/tag/v0.1.0) foi publicada em 30/11/2026 para o commit `ef864b9`. Os arquivos anexos incluem a chave pública Ed25519, o manifesto de atualização assinado e sua assinatura destacada. O workflow manual em `.github/workflows/release.yaml` só publica quando a entrada `publish` é explicitamente ativada; o padrão é `false`. O workflow usa o ambiente `mysample-releases`, com a chave privada de assinatura em `MYSAMPLE_RELEASE_PRIVATE_KEY` e a chave pública correspondente em `MYSAMPLE_RELEASE_PUBLIC_KEY`. A imagem v0.1.0 no GHCR foi verificada como publicamente acessível antes da publicação.

O host mantém seu próprio arquivo de chave pública confiável. Fixe e revise essa chave PEM de forma independente antes de usar um release; não busque o material de confiança no mesmo release que será verificado. No checkout do MySample, confira uma tag e depois aplique-a explicitamente:

```sh
./mysample check-update v0.1.0 --public-key /abs/file.pem
./mysample update v0.1.0 --public-key /abs/file.pem
```

`check-update` verifica a assinatura do release e o digest da imagem sem aplicar a atualização. `update` verifica ambos novamente, salva a imagem atual para rollback, instala a imagem da tag e reinicia o serviço; em seguida, verifica a saúde do serviço. Se a validação de saúde falhar, restaura a imagem salva e recupera o serviço anterior. Revise a tag e a chave antes de executar qualquer comando. Esses comandos não fazem deploy automático no ColdLab e não há processo de atualização automática.

## Revisão antes da instalação

Revise o diff do Git antes da instalação. O GitHub é o repositório de origem do projeto. A instalação local do Quadlet e a implantação no ColdLab são etapas distintas. Preserve o histórico Git independente do MySample.

A migração para o ColdLab é uma etapa separada e pendente. Antes de um cutover autorizado, confirme a disponibilidade de `127.0.0.1:18085` e valide o caminho pelo proxy HTTPS. Para reverter a imagem, execute `./mysample rollback`. Se o cutover já tiver sido autorizado e for necessário reverter a rota pública, direcione a rota existente de volta ao serviço Sites em `127.0.0.1:18082`. Não altere nenhuma das rotas antes dessa revisão e aprovação.

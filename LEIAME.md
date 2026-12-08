# Agenda Diplomática

Eventos presidenciais do Brasil com a França, os países árabes e os francófonos, e a agenda das embaixadas. Windows e Android.

- Windows: `dist\AgendaDiplomatica.exe` (portátil; o SmartScreen avisa porque não é assinado).
- Android: `AgendaDiplomatica.apk` (permitir "instalar apps desconhecidos").

## Informações
- A lista fica em `eventos.js`; cada item tem o link da fonte. Só entra o que foi lido numa fonte oficial.
- "Novidades oficiais" lê os canais da Agência Brasil, Agência Gov e Palácio do Eliseu ao abrir e a cada 3 horas, com o app aberto.
- Itamaraty e Planalto bloqueiam leitura automática: o app só tem o link para abrir.

- Para o que ainda não foi divulgado (`pendencias` em `eventos.js`), `coletor.js` roda no GitHub a cada 3 horas e guarda em `achados.json` as publicações oficiais que podem trazer a informação. O app mostra no evento.
- O GitHub desliga tarefas agendadas após 60 dias sem atividade no repositório; reative em Actions.

## Notificações
- Evento novo na lista gera notificação. No Android, `AvisosWorker` confere a cada 3 horas (aproximado) mesmo com o app fechado; no PC, só com o app aberto.

## Publicar uma versão
1. Mude a versão em `package.json` e em `core.js` (`VERSAO`).
2. `npm run dist` e `npm run apk`.
3. Envie o código e crie o release `vX.Y.Z` em github.com/Gustav4k/AgendaDiplomatica com o `.exe` e o `.apk`.

Eventos novos sem versão nova: basta atualizar `eventos.js` no ramo `main`.

## Sincronização
Código de 20 caracteres, dados cifrados no aparelho, guardados no servidor `ghmusic-sync` (o mesmo do GHMusic).

Guarde `~/.android/debug.keystore`: sem essa chave, um APK novo não instala por cima do antigo.

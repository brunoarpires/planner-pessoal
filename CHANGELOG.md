# Changelog

## 1.5.3 — 12/12/2026

- **Atividade compartilhada que se repete avisa uma vez só.** Antes, cada data gerada da série (até ~60 dias à frente, e mais uma a cada dia) mandava uma notificação "compartilhou ... em DD/MM" para a outra pessoa. Agora a pessoa recebe um único aviso na criação ("Fulano compartilhou "Lavar a louça" (repete diariamente) a partir de DD/MM às HH:MM"), e as datas seguintes entram na agenda sem novo aviso.
- Atividade compartilhada avulsa (sem repetição) continua avisando como antes.
- Banco: a migration `20261212100000_aviso_serie_compartilhada.sql` cria `avisar_serie_compartilhada` e faz `criar_compartilhada_rec` não enfileirar aviso por ocorrência. Não altera nem apaga dados existentes.

## 1.5.2 — 03/12/2026

- **Configuração do tempo de espera da notificação** (apenas administradores): em Ajustes, administradores podem configurar por quanto tempo a notificação fica esperando quando o celular está sem internet. Se a internet voltar antes desse tempo, a notificação aparece; se o tempo acabar antes, ela não aparece mais. O padrão continua 15 minutos. Essa configuração é diferente de "Lembrar antes da atividade", que define a antecedência do envio.

## 1.5.1 — 02/12/2026

- Correção das **notificações no celular**: se o FCM já tiver recusado a inscrição (404/410) e o servidor apagado a linha, o app deixa de regravar o endpoint morto e cria uma inscrição nova (também na primeira abertura após esta versão).
- Em Ajustes, **Ativar notificações neste aparelho** força a renovação.
- A Edge Function `lembretes` só marca o lembrete como enviado se o push for aceito; em falha libera para tentar de novo na janela do lembrete e registra `push ok` / `push falhou` nos logs.

## 1.5.0 — 02/12/2026

- Na criação de atividade, o lembrete padrão é **Celular**.
- A opção **Ambos** saiu do seletor (criação e edição). Continuam disponíveis Celular, Email e Nenhum.
- Registros antigos com Ambos seguem válidos; o default do banco passa a ser Celular.

## 1.4.0 — 01/12/2026

- Quando sai uma versão nova do app, aparece um aviso na aba **Avisos**, com o número da versão e um resumo curto do que mudou.
- O botão **Atualizar agora** instala a versão nova: ativa o service worker que está esperando, limpa só o cache do app e reinicia. O login e os seus dados não são apagados.
- Depois de atualizar, o aviso some sozinho e só volta quando houver uma versão ainda mais nova.
- O app confere se tem novidade ao abrir, ao voltar para a tela e de tempos em tempos.


## 1.3.2 — 01/12/2026

- Enquanto a remoção dos eventos roda (ou fica interrompida), a sincronização automática fica **pausada**, para não recriar o que já saiu.
- Depois de desconectar, o app não grava o token de novo sozinho. Para voltar a sincronizar, é preciso clicar em Conectar.
- A listagem no banco pagina todos os ids (não para no limite de 1000 linhas).
- Quem já desconectou e ainda vê eventos do Planner na Agenda pode **reconectar só para removê-los e desconectar**, sem voltar a enviar as atividades.
- Edge Function `google-sync` v14.


## 1.3.1 — 30/11/2026

- Ao remover os eventos do Planner na desconexão, o app lista e apaga em lotes, com barra de progresso (“X de Y eventos (NN%)”), e **só depois** desconecta, com “Pronto! N eventos removidos e conta desconectada”.
- Se a remoção for interrompida, a conta permanece conectada, o aviso diz quantos já saíram e dá para tentar de novo. O que já saiu não é removido outra vez (404 conta como sucesso).
- Edge Function `google-sync` v13 (`acao: 'desconectar'` com etapas `listar`, `remover` e `finalizar`).

## 1.3.0 — 30/11/2026

- Ao desconectar a Google Agenda, dá para **remover os eventos que o Planner criou** (e os lembretes) ou **manter os eventos e só desconectar**.
- Se for para remover, o app mostra o progresso (“Removendo eventos do Planner da sua agenda…”) e **só depois** desconecta, com “Eventos removidos e conta desconectada”. Compromissos pessoais não são alterados.
- Se o token expirar ou parte das exclusões falhar, a conta permanece conectada e a mensagem avisa que os eventos podem ter ficado.
- Edge Function `google-sync` v12 (`acao: 'desconectar'`).

## 1.2.0 — 29/11/2026

- Motivos do checklist reclassificados, com pontuação reequilibrada.

  **Não realizada:** Esqueci −5, Sem disposição −4 (`falta_disposicao`), Faltou tempo −3, Imprevisto ou saúde −1, Mudou o plano −2.

  **Foi feita:** Fiz bem 15, Fiz com esforço 13, Fiz com atraso 12, Fiz com ajuda 11, Fiz parcialmente 10.

- Comentário livre opcional. Chaves legadas mantêm os pontos históricos (`falta_tempo` −5, `sem_disposicao` −5, `mudou_plano` −2, `fiz_bem` 15, `parcial` 10), para o ranking não mudar retroativamente.

## 1.1.0 — 27/11/2026

- Aba **Avisos** na barra inferior, com contador de não lidos: checklist de dias anteriores não fechado, eventos órfãos na Google Agenda e erro de conexão com o Google (precisa reconectar).
- Em Ajustes, opção de **limpar eventos órfãos** (só aparece quando há o que limpar): lista título e data, pede confirmação e remove apenas eventos criados pelo próprio app (`plannerId`).
- Tabela `avisos_lidos` (RLS por usuário) guarda o que já foi visto, em todos os aparelhos.

## 1.0.0 — 27/11/2026

Primeira versão etiquetada da cópia pública (código já publicado em 22/11/2026). Inclui:

- Checklist em dias anteriores, sem bloquear o app
- Edição compartilhada dos campos comuns por qualquer participante
- Recorrência sem fim, janela de 60 dias e mudança de data em “esta e as próximas”
- Pontuação, ranking, lembretes (Web Push) e sincronização com o Google Agenda

A limpeza automática de eventos órfãos no Google Agenda ainda não faz parte desta versão.

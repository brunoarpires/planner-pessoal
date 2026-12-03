# Planner Pessoal

Projeto pessoal que comecei nas férias, pela necessidade de ter mais controle do meu tempo — e de um planner em português, com datas **dd/mm/aaaa**, que funcionasse no celular e no computador e pudesse ser compartilhado com a família.

O código está aberto (licença MIT) para quem quiser rodar no próprio ambiente. As telas abaixo usam **dados fictícios**.

![Planner Pessoal](docs/screenshots/capa-1200x627.png)

| Dia e checklist (desktop) | Nova atividade / recorrência | Ranking do mês (celular) |
|---|---|---|
| ![Dia](docs/screenshots/desktop-dia-checklist.png) | ![Recorrência](docs/screenshots/desktop-recorrencia.png) | ![Mês](docs/screenshots/mobile-mes-ranking.png) |

| Lembrete (Celular padrão) |
|---|
| ![Lembrete](docs/screenshots/desktop-lembrete-celular.png) |

| Avisos | Como foi a atividade | Dia (celular) |
|---|---|---|
| ![Avisos](docs/screenshots/desktop-avisos.png) | ![Motivo](docs/screenshots/desktop-motivo-checklist.png) | ![Dia no celular](docs/screenshots/mobile-dia-checklist.png) |

| Atualizar o app | Depois de atualizar | Atualizar (celular) |
|---|---|---|
| ![Atualizar](docs/screenshots/desktop-aviso-atualizacao.png) | ![Depois](docs/screenshots/desktop-aviso-atualizacao-depois.png) | ![Atualizar no celular](docs/screenshots/mobile-aviso-atualizacao.png) |

| Por que não foi realizada | Atividade compartilhada | Edição compartilhada |
|---|---|---|
| ![Não feita](docs/screenshots/desktop-motivo-nao-feito.png) | ![Compartilhada](docs/screenshots/desktop-compartilhada.png) | ![Edição](docs/screenshots/desktop-edicao-compartilhada.png) |

| Ajustes (Meu dia) | Google Agenda | Desconectar a Agenda |
|---|---|---|
| ![Ajustes](docs/screenshots/desktop-ajustes.png) | ![Google](docs/screenshots/desktop-ajustes-google.png) | ![Desconectar](docs/screenshots/desktop-desconectar-google.png) |

Mais telas (incluindo versões para celular) em [`docs/screenshots/`](docs/screenshots).

O app é um PWA (React + TypeScript + Vite + Tailwind) com **Supabase** (Auth, Postgres com Row Level Security e Edge Functions). Diferente do app de finanças, **não há modo 100% offline**: é preciso entrar com a conta.

## Funcionalidades

- 📅 **Dia:** lista do dia com horário, duração e categorias; criar, editar e apagar atividades.
- ✅ **Checklist do fim do dia:** cada item precisa de um status pessoal (não vale só “marcar como feito”). Atividades pendentes no fim do dia **não bloqueiam** o app. Dias anteriores sem checklist fechado aparecem na aba **Avisos**.
- 🔁 **Recorrência:** a cada X horas, diária, semanal, mensal ou anual, com término, quantidade ou **sem fim** — e edição/exclusão em “só esta ocorrência” ou “esta e as próximas” (inclusive **mudar a data** da série).
- 👨‍👩‍👧‍👦 **Família:** cada pessoa tem a própria conta; tarefas podem ser só suas ou compartilhadas (com a família inteira ou com pessoas escolhidas).
- 🏆 **Pontuação e ranking** mensal da família.
- 🔔 **Lembretes no celular** (Web Push) e, se o Google Agenda estiver conectado, lembrete por e-mail do próprio Google.
- 📆 **Sincronização com o Google Agenda:** o planner envia as atividades e importa os eventos da agenda (hoje até 14 dias à frente). Ao **desconectar**, dá para **remover os eventos que o Planner criou** (e os lembretes), com barra de progresso, ou só desconectar. Em Ajustes, se existirem **eventos órfãos** (criados pelo app cuja atividade já não existe), dá para revisar a lista e removê-los com confirmação.
- 🔔 **Avisos:** aba com os avisos necessários (versão nova do app, checklist atrasado, órfãos na Agenda e erro do Google), com contador de não lidos. Quando sai uma versão nova, o botão **Atualizar agora** limpa o cache e reinicia o app, sem apagar o login; o aviso some depois de atualizar e só volta em uma versão mais nova.
- 👤 **Perfil (Meu dia):** cada pessoa configura nome, início, duração e fim do dia, antecipação dos lembretes, notificações neste aparelho e a conexão com o Google Agenda (detalhes abaixo).
- 🌙 Tema claro, escuro ou automático; menu inferior no celular e lateral no computador. Instalável como **PWA**.

## Perfil (Meu dia)

Em **Ajustes**, cada pessoa configura o próprio perfil. Esses dados ficam na linha dela em `membros` e valem só para ela — o parceiro ou outro familiar tem o próprio conjunto.

### Meu dia

- **Nome:** como a pessoa aparece na família, no ranking e nas tarefas compartilhadas.
- **Início do dia:** horário em que o dia planejado começa.
- **Horas no dia:** duração planejada, de 1 a 24 horas. Ao criar uma tarefa compartilhada, a duração precisa caber no dia de **cada** participante.
- **Fim do dia (obrigatório):** horário de **fechamento do checklist**. O app avisa se ainda houver itens sem status nesse horário (e o lembrete de fim de dia dispara 30 minutos antes e no próprio horário).
- **Lembrar antes da atividade (min):** de 0 a 240 minutos. Esse valor é a antecedência dos avisos no celular **e** dos lembretes do evento no Google Agenda.

O fuso usado pelo app para “agora” e para o fechamento do dia vem do cadastro do membro (padrão `America/Sao_Paulo`). **Não há seletor de fuso em Ajustes** — o valor é o padrão do banco, a menos que seja alterado por outro meio.

### Integrações

- **Ativar notificações neste aparelho:** cadastra este navegador para **Web Push**. Sem essa ativação neste aparelho, o canal “celular” da atividade não chega aqui.
- **Google Agenda:** conectar, reconectar, desconectar e **Sincronizar agora**. Depois de conectado, o app mostra a data da última sincronização. Ao **desconectar**, dá para **remover os eventos que o Planner criou** (primeiro o app apaga esses eventos e os lembretes, mostra a barra de progresso “X de Y eventos (NN%)” e só então desconecta) ou **manter os eventos e só desconectar**. Compromissos pessoais não são alterados. Se o acesso expirar ou parte das exclusões falhar, a conta permanece conectada e a mensagem explica que os eventos podem ter ficado. Se houver eventos órfãos criados pelo planner, aparece também a opção de revisar e removê-los (só esses; os outros compromissos da Agenda não entram). Os lembretes por e-mail das atividades passam pelo Google Agenda (veja *Lembretes*), então é preciso conectar a agenda para usar o canal “e-mail”.

O canal do lembrete **não é um interruptor geral do perfil**. Em cada atividade a pessoa escolhe **celular** (padrão na criação), **e-mail** ou **nenhum**. A opção **ambos** saiu da UI na v1.5.0 (registros antigos com ambos continuam válidos). O canal é pessoal: na tarefa compartilhada, quem cria aplica a escolha na própria cópia; os demais começam no default do banco (celular) e ajustam a sua.

### Família e participantes

Uma conta entra em **uma família** (não dá para participar de duas ao mesmo tempo). Quem cria a família vira administrador.

Em Ajustes, todos vêem a lista de participantes (com o horário de fim do dia de cada um). O **administrador** ainda pode:

- **Convidar:** WhatsApp, e-mail ou copiar o link (`?convite=CODIGO`), e também compartilhar pelo sistema do aparelho.
- Ver e **gerar um novo código** de 8 caracteres (o anterior deixa de valer).
- **Tornar admin**, **tirar admin** ou **remover** um membro. Precisa permanecer **pelo menos um administrador**.

O administrador também gerencia as **categorias** da família (nome, emoji, cor e subcategorias). *Sair da conta* encerra a sessão neste aparelho.

## Dia e checklist

Cada atividade tem título, data, horário, duração, categoria (e subcategoria), observação e canal de lembrete. **Não é possível criar atividade no passado.** O checklist, no entanto, pode ser preenchido ou corrigido no dia de hoje e em **dias já passados**.

Para o checklist, “checada” significa que a pessoa escolheu um motivo: **como foi** (se fez) ou **por que não foi realizada**. O comentário livre é opcional. No fim do dia, o que ainda estiver pendente gera os lembretes de fechamento; o app **não trava** o uso. Cada dia anterior ainda sem checklist fechado aparece como aviso na aba **Avisos**, com um atalho que abre aquele dia.

## Recorrências

Tipos: **a cada X horas**, **diária**, **semanal**, **mensal** ou **anual**. A série pode ter data de término, quantidade de ocorrências ou ficar **sem fim**.

O servidor materializa as ocorrências numa janela móvel de **60 dias** à frente (e recompõe quando necessário). Ao editar ou apagar, a pessoa escolhe:

- **Só esta** ocorrência.
- **Esta e as próximas** (as anteriores da série ficam como estavam), inclusive para **mudar a data**: as ocorrências abertas e a regra da série são deslocadas juntas, via as RPCs `mover_proximas` e `excluir_proximas`. A exclusão em cadeia **não apaga** ocorrências que já tenham status pessoal preenchido.

## Tarefas compartilhadas

Uma atividade pode ser só da pessoa, da **família inteira** ou de **pessoas escolhidas** (quem cria entra automaticamente). A RPC `criar_compartilhada` cria a própria cópia para cada participante, no próprio dia, respeitando a duração do dia dela.

Regras de edição, como o código faz hoje:

- Qualquer participante pode alterar os **campos comuns** (título, horário, data, observação, duração, categoria) e a alteração se propaga para as outras cópias.
- **Apagar a tarefa para todo mundo** continua sendo só de quem criou. Os demais podem **retirar a própria cópia**.
- O canal de lembrete e o checklist (status, pontos) são **pessoais**.

## Pontuação e ranking

A pontuação de cada atividade, aplicada quando a pessoa preenche o checklist (coluna gerada `atividades.pontos`, espelhada em `src/regras.ts`):

**Não realizada**

| Motivo | Chave | Pontos |
|---|---|---:|
| 🙈 Esqueci | `esqueci` | −5 |
| 😓 Sem disposição | `falta_disposicao` | −4 |
| 🕐 Faltou tempo | `tempo_insuficiente` | −3 |
| ⚡ Imprevisto ou saúde | `imprevisto` | −1 |
| 🔄 Mudou o plano | `mudanca_plano` | −2 |

**Foi feita**

| Motivo | Chave | Pontos |
|---|---|---:|
| 😄 Fiz bem | `fiz_bem` | 15 |
| 💪 Fiz com esforço | `com_esforco` | 13 |
| ⏰ Fiz com atraso | `com_atraso` | 12 |
| 🙏 Fiz com ajuda | `com_ajuda` | 11 |
| 😐 Fiz parcialmente | `parcial` | 10 |

Registros antigos com as chaves anteriores **mantêm os pontos da época**, para o ranking não mudar retroativamente: `falta_tempo` −5, `sem_disposicao` −5 (a opção nova “Sem disposição” usa `falta_disposicao` −4), `mudou_plano` −2, `fiz_bem` 15 e `parcial` 10. Se a pessoa reabre um registro legado e fica no mesmo slot, a chave antiga é preservada.

O ranking do mês (e a tela do mês) usa essa pontuação, calculada no servidor (`ranking_mensal`). Só entra quem é da mesma família.

## Lembretes

Há dois caminhos **distintos** — um no celular, outro no Google Agenda. **Não há envio de e-mail pelo próprio app** (não há integração com serviço de e-mail transacional).

- **Celular (Web Push):** uma Edge Function (`lembretes`), disparada pelo **pg_cron a cada 5 minutos**, envia o aviso no navegador em que a pessoa ativou as notificações. Usa o horário da atividade menos os minutos do perfil, no fuso do membro. Se o canal da atividade for só “e-mail” ou “nenhum”, essa function **não** manda push. No fim do dia, avisa **30 minutos antes** e **no horário** de fechamento se ainda houver item sem checklist. Se o FCM recusar a inscrição (404/410) e o servidor apagar a linha, o app renova a inscrição na abertura (ou pelo botão em Ajustes) em vez de regravar o endpoint morto; o lembrete só é marcado como enviado se o push for aceito. **Tempo de espera da notificação** (v1.5.2): administradores podem configurar em Ajustes por quanto tempo a notificação fica esperando quando o celular está sem internet (padrão: 15 minutos). Se a internet voltar antes, a notificação aparece; se não, é descartada. Valor armazenado em `familias.notificacao_ttl_min`.
- **E-mail:** vem do **lembrete do evento no Google Agenda** (e-mail e/ou popup, conforme o canal), com a mesma antecedência configurada no perfil. Sem Agenda conectada, o canal “e-mail” não tem efeito.

## Google Agenda

A Edge Function `google-sync` (o token fica só no servidor, na tabela `google_tokens`):

- **Envia** para a Agenda as atividades com sincronização pendente, a partir de ontem.
- **Importa** os eventos da Agenda de **hoje até 14 dias à frente**. Eventos que o próprio planner criou (marcados com a propriedade privada `plannerId`) são ignorados na importação, para não duplicar. Os demais entram na tabela `eventos_google` e aparecem no dia.
- **Órfãos:** eventos do próprio app cuja atividade já não existe (ou que são duplicata do evento canônico) podem ser listados e removidos em Ajustes, com confirmação. Só entram eventos com `plannerId`; o restante da Agenda não é alterado. A function também pode fazer essa limpeza automaticamente no máximo cerca de 1 vez por hora (ou na hora, se o corpo da chamada tiver `forcarLimpeza`).
- **Desconectar:** a ação `desconectar` da `google-sync` (v14) lista e apaga só os eventos com a marca `plannerId` (e os ids guardados em `atividades.google_event_id` / `google_exclusoes`) em lotes (`etapa: 'listar' | 'remover' | 'finalizar'`), com barra de progresso no app. Enquanto isso, a sincronização automática fica pausada. A listagem no banco pagina todos os ids (não para em 1000). Se tudo der certo, revoga o token e limpa o mapeamento; o token não é gravado de novo sozinho. A opção de manter os eventos só desconecta, sem apagar nada na Agenda. Se a remoção for interrompida, a conta permanece conectada e dá para tentar de novo (404 conta como sucesso). Quem ainda vê eventos do Planner na Agenda pode “Reconectar só para removê-los e desconectar”, sem voltar a enviar atividades.

A sincronização roda ao **abrir o app**, ao **voltar para a aba**, **alguns segundos depois de editar** e no botão **Sincronizar agora**. O arquivo padrão [`supabase/cron.sql`](supabase/cron.sql) agenda só os lembretes (a cada 5 minutos); um job extra de `google-sync` é opcional, se você quiser a agenda atualizada mesmo com o app fechado.


## Novidades

### v1.5.2 (03/12/2026)

- Administradores podem configurar, em Ajustes, por quanto tempo a notificação espera quando o celular está sem internet (padrão: 15 minutos). Se a internet voltar antes, ela aparece; se o tempo acabar antes, ela não aparece mais. É diferente de "Lembrar antes da atividade".

### v1.5.1 (02/12/2026)

- Correção das notificações no celular: renovação da inscrição push quando o servidor a recusou; logs do resultado de cada push; lembrete só marcado como enviado após aceite.

### v1.5.0 (02/12/2026)

- Na criação de atividade, o lembrete padrão é **Celular**.
- A opção **Ambos** saiu do seletor (criação e edição). Continuam disponíveis Celular, Email e Nenhum.
- Registros antigos com Ambos seguem válidos; o default do banco passa a ser Celular.

### v1.4.0 (01/12/2026)

- Quando sai uma versão nova, aparece um aviso na aba **Avisos**, com o número da versão e um resumo curto do que mudou.
- O botão **Atualizar agora** instala a versão: ativa o service worker que está esperando, limpa só o cache do app e reinicia. O login e os dados não são apagados.
- Depois de atualizar, o aviso some sozinho e só volta quando houver uma versão ainda mais nova.
- O app confere se tem novidade ao abrir, ao voltar para a tela e de tempos em tempos.

### v1.3.2 (01/12/2026)

- Enquanto a remoção roda (ou é interrompida), a sincronização automática fica pausada, para não recriar o que já saiu.
- Depois de desconectar, o token não é gravado de novo sozinho; tem que clicar em Conectar.
- A listagem no banco pagina todos os ids (não para em 1000). Quem ainda vê eventos do Planner na Agenda pode “Reconectar só para removê-los e desconectar”.
- Edge Function `google-sync` v14.

### v1.3.1 (30/11/2026)

- Ao remover os eventos do Planner na desconexão, o app mostra o progresso em lotes (“X de Y eventos (NN%)”) e **só depois** desconecta, com “Pronto! N eventos removidos e conta desconectada”.
- Se a remoção for interrompida, a conta permanece conectada, o aviso diz quantos já saíram (sem o erro técnico “non-2xx”) e dá para tentar de novo.
- Edge Function `google-sync` v13 (`acao: 'desconectar'` com etapas `listar`, `remover` e `finalizar`).

### v1.3.0 (30/11/2026)

- Ao **desconectar a Google Agenda**, dá para **remover os eventos que o Planner criou** (e os lembretes) ou **manter os eventos e só desconectar**.
- Se for para remover, o app mostra “Removendo eventos do Planner da sua agenda…” e **só depois** desconecta, com “Eventos removidos e conta desconectada”. Compromissos pessoais não são alterados.
- Se o acesso expirar ou parte das exclusões falhar, a conta permanece conectada e a mensagem avisa que os eventos podem ter ficado.
- Edge Function `google-sync` v12 (`acao: 'desconectar'`).

### v1.2.0 (29/11/2026)

- Motivos do checklist reclassificados, com pontuação reequilibrada: 5 opções quando **não foi realizada** e 5 quando **foi feita** (veja a tabela em *Pontuação e ranking*).
- O comentário livre passa a ser opcional; o motivo escolhido já explica o porquê.
- Chaves antigas e seus pontos históricos são preservados (a opção nova “Sem disposição” usa `falta_disposicao` −4, distinta da legada `sem_disposicao` −5).

### v1.1.0 (27/11/2026)

- Aba **Avisos** na barra inferior, com contador de não lidos: checklist de um dia anterior não fechado (abre o dia), eventos órfãos na Google Agenda (vai para Ajustes) e erro do Google que pede reconexão.
- Limpeza **manual** de órfãos em Ajustes (a opção só aparece quando há o que limpar): mostra título e data, pede confirmação e remove apenas eventos criados pelo planner.
- O estado lido/não lido fica na tabela `avisos_lidos` (cada pessoa vê só as próprias linhas).

### v1.0.0 (27/11/2026)

Primeira versão etiquetada do código público (já publicado em 22/11/2026). O repositório privado não recebeu commits novos depois dessa cópia; esta release formaliza a versão e documenta o que o app já faz:

- Checklist do dia **e de dias anteriores** (pode preencher ou corrigir o passado; pendências não travam o app).
- Edição dos **campos comuns** de uma tarefa compartilhada por **qualquer participante**.
- Recorrência **sem fim** por padrão, janela móvel de 60 dias, e **mudança de data** no modo “esta e as próximas”.
- Pontuação com motivos de “não feito”, celebração ao concluir o dia e lembretes (Web Push + Google Agenda).

A limpeza automática de eventos órfãos no Google Agenda ainda **não** faz parte desta versão.

## Família e contas

Cada pessoa cria a **própria conta** (e-mail e senha). Quem cria a família vira administrador e convide os demais com o **código de 8 caracteres** ou o link `?convite=CODIGO` (há botão direto de WhatsApp, e-mail, copiar link e compartilhar). Uma pessoa só participa de **uma** família por conta.

Papéis:

- **Administrador:** convites, código novo, promover/rebaixar/remover, categorias da família. Não pode deixar a família sem nenhum admin.
- **Membro:** usa o próprio dia, o checklist, as tarefas compartilhadas e o ranking; não gerencia convites nem papéis.

As políticas de segurança ficam no Postgres (Row Level Security): cada um lê o que é da própria família.

## Arquitetura

```mermaid
flowchart TB
  App[App React / PWA] --> Auth[Supabase Auth]
  App --> PG[Postgres com RLS]
  App -->|ao abrir, ao editar, manual| GSync[Edge Function google-sync]
  Cron[pg_cron a cada 5 min] --> Lemb[Edge Function lembretes]
  Lemb -->|Web Push| Cel[Celular da pessoa]
  GSync -->|atividades e eventos| GCal[Google Agenda]
  GCal -->|e-mail / popup do evento| Email[Lembrete por e-mail]
```

## Stack

React 19, TypeScript, Vite, Tailwind CSS, Supabase (Auth, Postgres com RLS, Edge Functions em Deno, pg_cron), Web Push (VAPID), API do Google Calendar, vite-plugin-pwa (Workbox, `registerType: prompt`, `/version.json` sem cache, script `push-sw.js`). Testes de pontuação, regras, órfãos, avisos e atualização em `scripts/test-regras.mjs`, `scripts/test-google-orfaos.mjs`, `scripts/test-avisos.mjs` e `scripts/test-atualizacao.mjs` (não é Vitest).

## Como rodar

Precisa do [Node.js](https://nodejs.org) 20 ou superior e de um projeto no [Supabase](https://supabase.com) (o app não abre sem conta).

```bash
cp .env.example .env   # preencha as chaves do Supabase (e, se for usar, as do Google)
npm install
npm run dev        # http://localhost:5173
npm run build
npm run preview    # http://localhost:4173
npm test           # regras, limpeza de órfãos, avisos e atualização
```

### Instalar no celular

Publique o app (veja *Vercel* abaixo) e abra o link no aparelho:

- **Android (Chrome):** menu ⋮ → **Instalar app** (ou "Adicionar à tela inicial").
- **iPhone (Safari):** Compartilhar → **Adicionar à Tela de Início**. Para o Web Push no iPhone, o PWA precisa estar instalado na tela inicial.

### Supabase, uma vez só

1. Crie um projeto em [supabase.com](https://supabase.com) (região **South America (São Paulo)** é uma boa escolha). Guarde a senha do banco.
2. **SQL Editor:** rode, **na ordem**, todos os arquivos de [`supabase/migrations/`](supabase/migrations). Pode rodar de novo.
3. **Project Settings → API:** copie a **Project URL** e a chave **anon** / publishable para o `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). **Nunca** coloque a `service_role` no frontend.
4. **Authentication → URL Configuration:** *Site URL* = endereço do app; em *Redirect URLs*, o mesmo endereço com `/**` (e `http://localhost:5173/**` para desenvolvimento).
5. **Edge Functions:** faça o deploy de [`supabase/functions/lembretes`](supabase/functions/lembretes) e, se for usar a Agenda, de [`supabase/functions/google-sync`](supabase/functions/google-sync).
6. **Web Push:** gere um par VAPID e coloque `VITE_VAPID_PUBLIC_KEY` no app e as chaves correspondentes nos secrets da function `lembretes`.
7. **Cron dos lembretes:** rode [`supabase/cron.sql`](supabase/cron.sql) no SQL Editor (dispara `lembretes` a cada 5 minutos). Exige a extensão `pg_cron` e o `pg_net`.
8. **Google Agenda (opcional):** crie credenciais OAuth no Google Cloud, configure as variáveis da function `google-sync` e as `VITE_GOOGLE_*` do app. Sem isso, o planner funciona normalmente; só não sincroniza a Agenda nem envia o lembrete por e-mail do Google.
9. Abra o app, crie a conta, crie a família e convide as outras pessoas.

O arquivo `.env.example` pode mencionar outras chaves de serviços que **não são usadas** pelo código atual dos lembretes. Siga só o que este README descreve.

### Vercel

[vercel.com](https://vercel.com) → *Add New → Project* → importe este repositório. A Vercel detecta **Vite** (`npm run build`, pasta `dist`). Cadastre as variáveis `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e, se for o caso, `VITE_VAPID_PUBLIC_KEY` e as do Google, depois faça o deploy.

A cada `git push` o site atualiza.

## Testes

```bash
npm test    # regras de pontuação/recorrência, limpeza de órfãos, avisos e atualização
```

## Limitações

- **Não há modo 100% offline.** É preciso login e conexão para carregar e gravar as atividades.
- Uma conta participa de **uma** família. Para ter outra, é preciso outra conta.
- Não dá para criar atividade no passado (o checklist de dias passados pode ser preenchido ou corrigido).
- Lembrete por e-mail depende do **Google Agenda** conectado; o app não envia e-mail próprio.
- A importação da Agenda cobre **hoje até 14 dias à frente**. A materialização das recorrências cobre **60 dias** à frente.
- Web Push no iPhone exige o app instalado na tela inicial, e a pessoa precisa ativar as notificações naquele aparelho.
- O fuso do membro não é editável na tela de Ajustes (padrão `America/Sao_Paulo`).

## Licença

[MIT](LICENSE)

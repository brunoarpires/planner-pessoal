# Instalação e Configuração — Planner Pessoal

Este guia detalha como configurar e publicar o Planner Pessoal do zero, incluindo Supabase, Edge Functions, Web Push, Google Agenda e Vercel.

## Sumário

- [Pré-requisitos](#pré-requisitos)
- [1. Clonar e instalar dependências](#1-clonar-e-instalar-dependências)
- [2. Configurar o Supabase](#2-configurar-o-supabase)
  - [2.1. Criar projeto](#21-criar-projeto)
  - [2.2. Executar migrations](#22-executar-migrations)
  - [2.3. Configurar autenticação](#23-configurar-autenticação)
  - [2.4. Edge Functions](#24-edge-functions)
  - [2.5. Web Push (VAPID)](#25-web-push-vapid)
  - [2.6. Cron (lembretes)](#26-cron-lembretes)
  - [2.7. Google Agenda (opcional)](#27-google-agenda-opcional)
- [3. Configurar variáveis de ambiente](#3-configurar-variáveis-de-ambiente)
- [4. Testar localmente](#4-testar-localmente)
- [5. Publicar na Vercel](#5-publicar-na-vercel)
- [6. Instalar o PWA no celular](#6-instalar-o-pwa-no-celular)
- [7. Primeira utilização](#7-primeira-utilização)
- [Resolução de problemas](#resolução-de-problemas)

---

## Pré-requisitos

- **Node.js 20 ou superior** ([nodejs.org](https://nodejs.org))
- Conta no **Supabase** ([supabase.com](https://supabase.com))
- Conta na **Vercel** ([vercel.com](https://vercel.com)) — opcional, mas recomendado para hospedagem
- **Supabase CLI** ([docs.supabase.com/guides/cli](https://supabase.com/docs/guides/cli)) — para fazer deploy das Edge Functions
- Conta no **Google Cloud** ([console.cloud.google.com](https://console.cloud.google.com)) — apenas se for usar a integração com Google Agenda (opcional)

---

## 1. Clonar e instalar dependências

```bash
git clone https://github.com/brunoarpires/planner-pessoal.git
cd planner-pessoal
npm install
```

---

## 2. Configurar o Supabase

### 2.1. Criar projeto

1. Acesse [supabase.com](https://supabase.com) e faça login.
2. Clique em **New Project**.
3. Escolha:
   - **Nome do projeto**: ex. `planner-pessoal`
   - **Senha do banco de dados**: guarde-a em local seguro
   - **Região**: recomendado **South America (São Paulo)** para menor latência no Brasil
4. Aguarde a criação do projeto (pode levar alguns minutos).

### 2.2. Executar migrations

As migrations criam todas as tabelas, funções, triggers e políticas de segurança (Row Level Security) necessárias.

**Opção 1: SQL Editor (via interface web)**

1. No painel do Supabase, vá em **SQL Editor**.
2. Abra cada arquivo de [`supabase/migrations/`](../supabase/migrations/) **na ordem** (do mais antigo para o mais recente, seguindo a data no nome do arquivo).
3. Cole o conteúdo de cada arquivo no editor e clique em **Run**.
4. Repita até executar todas as 27 migrations.

**Opção 2: Supabase CLI (recomendado)**

```bash
# Faça login no Supabase CLI
npx supabase login

# Ligue o projeto local ao projeto remoto
npx supabase link --project-ref SEU-PROJECT-REF

# Execute todas as migrations
npx supabase db push
```

Troque `SEU-PROJECT-REF` pelo identificador do projeto (encontrado em **Project Settings → General**).

### 2.3. Configurar autenticação

1. Vá em **Authentication → URL Configuration**.
2. Configure:
   - **Site URL**: URL do app publicado (ex. `https://seu-app.vercel.app`)
   - **Redirect URLs**: Adicione:
     - `https://seu-app.vercel.app/**`
     - `http://localhost:5173/**` (para desenvolvimento local)

Isso permite que o Supabase Auth redirecione os usuários após login/logout.

### 2.4. Edge Functions

O Planner usa duas Edge Functions:

- **lembretes**: Envia notificações Web Push (executada pelo cron a cada 5 minutos)
- **google-sync**: Sincroniza com o Google Agenda (chamada pelo app e, opcionalmente, pelo cron)

#### Deploy das Edge Functions

```bash
# Faça login no Supabase CLI (se ainda não fez)
npx supabase login

# Ligue o projeto (se ainda não fez)
npx supabase link --project-ref SEU-PROJECT-REF

# Faça deploy da função de lembretes
npx supabase functions deploy lembretes

# Faça deploy da função do Google (se for usar)
npx supabase functions deploy google-sync
```

### 2.5. Web Push (VAPID)

As notificações no celular usam o padrão **Web Push**, que requer um par de chaves VAPID.

#### Gerar chaves VAPID

```bash
npx web-push generate-vapid-keys
```

Você verá algo como:

```
=======================================

Public Key:
BGxS...

Private Key:
5J8...

=======================================
```

#### Configurar secrets da função `lembretes`

```bash
npx supabase secrets set VAPID_PUBLIC_KEY="BGxS..." --env-file
npx supabase secrets set VAPID_PRIVATE_KEY="5J8..." --env-file
npx supabase secrets set VAPID_SUBJECT="mailto:voce@email.com" --env-file
```

Troque `voce@email.com` pelo seu e-mail.

**Importante**: A chave **pública** (`VAPID_PUBLIC_KEY`) também vai no `.env` do app (veja [seção 3](#3-configurar-variáveis-de-ambiente)).

### 2.6. Cron (lembretes)

O arquivo [`supabase/cron.sql`](../supabase/cron.sql) agenda a função `lembretes` para rodar a cada 5 minutos.

#### Configurar

1. **Gerar um secret para o cron**:
   ```bash
   # Gere uma string longa e aleatória (ex. usando openssl)
   openssl rand -base64 32
   ```

2. **Configurar o secret no Supabase**:
   ```bash
   npx supabase secrets set CRON_SECRET="SEU-SECRET-GERADO" --env-file
   ```

3. **Editar o arquivo `supabase/cron.sql`**:
   - Troque `SEU-PROJETO` pela URL do seu projeto (ex. `meu-projeto.supabase.co`).
   - Troque `CRON_SECRET` pelo secret que você gerou.

4. **Executar o script no SQL Editor**:
   - Vá em **SQL Editor** → cole o conteúdo de `supabase/cron.sql` → **Run**.

#### Verificar

Para conferir se o cron está ativo:

```sql
select * from cron.job;
```

Você deve ver uma linha com `jobname = 'planner-lembretes'` e `schedule = '*/5 * * * *'`.

#### Desabilitar (se necessário)

```sql
select cron.unschedule('planner-lembretes');
```

### 2.7. Google Agenda (opcional)

A integração com o Google Agenda permite:
- Enviar atividades do Planner para a Agenda
- Importar eventos da Agenda para o Planner
- Receber lembretes por e-mail via Google

**Se você não for usar**, pule esta seção. O app funciona normalmente sem o Google Agenda.

#### Criar credenciais OAuth no Google Cloud

1. Acesse [console.cloud.google.com](https://console.cloud.google.com).
2. Crie um novo projeto (ou use um existente).
3. Ative a **Google Calendar API**:
   - **APIs & Services → Library** → pesquise "Google Calendar API" → **Enable**.
4. Crie credenciais OAuth 2.0:
   - **APIs & Services → Credentials** → **Create Credentials → OAuth client ID**.
   - Tipo: **Web application**.
   - **Authorized redirect URIs**: Adicione:
     - `https://seu-app.vercel.app/ajustes` (troque pela URL real do seu app)
     - `http://localhost:5173/ajustes` (para desenvolvimento local)
5. Copie o **Client ID** e o **Client Secret**.

#### Configurar secrets da função `google-sync`

```bash
npx supabase secrets set GOOGLE_CLIENT_ID="SEU-CLIENT-ID.apps.googleusercontent.com" --env-file
npx supabase secrets set GOOGLE_CLIENT_SECRET="SEU-CLIENT-SECRET" --env-file
```

#### Variáveis de ambiente do app

No `.env` (veja [seção 3](#3-configurar-variáveis-de-ambiente)), adicione:

```env
VITE_GOOGLE_CLIENT_ID=SEU-CLIENT-ID.apps.googleusercontent.com
VITE_GOOGLE_REDIRECT_URI=https://seu-app.vercel.app/ajustes
```

#### Cron do Google (opcional)

Se quiser que a sincronização rode **mesmo com o app fechado**, agende a função `google-sync`:

```sql
select cron.schedule('planner-google-sync', '*/10 * * * *', $$
  select net.http_post(
    url := 'https://SEU-PROJETO.supabase.co/functions/v1/google-sync',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer CRON_SECRET'),
    body := '{}'::jsonb)
$$);
```

Troque `SEU-PROJETO` e `CRON_SECRET` pelos valores reais. Esse cron roda a cada 10 minutos (ajuste conforme necessário).

---

## 3. Configurar variáveis de ambiente

Copie o arquivo de exemplo:

```bash
cp .env.example .env
```

Edite o `.env` e preencha:

```env
# URL e chave anon do Supabase (obrigatório)
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-anon-publica

# Chave pública VAPID (obrigatório para notificações)
VITE_VAPID_PUBLIC_KEY=BGxS...

# Google Agenda (opcional)
VITE_GOOGLE_CLIENT_ID=SEU-CLIENT-ID.apps.googleusercontent.com
VITE_GOOGLE_REDIRECT_URI=https://seu-app.vercel.app/ajustes
```

**Onde encontrar `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`?**

No painel do Supabase:
- **Project Settings → API**
- Copie a **Project URL** (campo `URL`)
- Copie a chave **anon public** (campo `anon` / `public`)

**Nunca** coloque a chave `service_role` no frontend ou no `.env` — ela deve ficar apenas nos secrets do Supabase.

---

## 4. Testar localmente

```bash
npm run dev
```

Abra [http://localhost:5173](http://localhost:5173) no navegador.

Teste:
- Criar conta
- Criar família
- Adicionar atividades
- Checklist
- Ativar notificações (você verá um pedido de permissão do navegador)

**Nota**: Para testar notificações localmente, você precisa servir o app via HTTPS ou usar `localhost` (o navegador só permite Web Push em contextos seguros).

---

## 5. Publicar na Vercel

### Importar o projeto

1. Acesse [vercel.com](https://vercel.com) e faça login.
2. Clique em **Add New → Project**.
3. Importe o repositório do GitHub (`brunoarpires/planner-pessoal`).
4. A Vercel detecta automaticamente que é um projeto **Vite** e configura:
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`

### Configurar variáveis de ambiente

Na tela de configuração do projeto (ou depois em **Settings → Environment Variables**), adicione:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_VAPID_PUBLIC_KEY`
- `VITE_GOOGLE_CLIENT_ID` (se for usar Google Agenda)
- `VITE_GOOGLE_REDIRECT_URI` (ex. `https://seu-app.vercel.app/ajustes`)

### Deploy

Clique em **Deploy**. A cada `git push` na branch `main`, a Vercel faz deploy automático.

### Atualizar URLs no Supabase

Depois do primeiro deploy, copie a URL da Vercel (ex. `https://seu-app.vercel.app`) e atualize:

1. **Supabase → Authentication → URL Configuration**:
   - **Site URL**: `https://seu-app.vercel.app`
   - **Redirect URLs**: `https://seu-app.vercel.app/**`

2. **Google Cloud Console → Credentials** (se usar Google Agenda):
   - Adicione `https://seu-app.vercel.app/ajustes` em **Authorized redirect URIs**.

3. **`supabase/cron.sql`** (se já rodou o cron local com `localhost`):
   - Atualize a URL no script para a URL da Vercel.

---

## 6. Instalar o PWA no celular

Depois de publicar o app:

### Android (Chrome)

1. Abra a URL do app no Chrome.
2. Toque no menu **⋮** (canto superior direito).
3. Selecione **Instalar app** (ou "Adicionar à tela inicial").
4. Confirme e o app aparece na tela inicial como um app nativo.

### iPhone (Safari)

1. Abra a URL do app no Safari.
2. Toque no botão **Compartilhar** (ícone de quadrado com seta).
3. Selecione **Adicionar à Tela de Início**.
4. Confirme e o app aparece na tela inicial.

**Importante no iPhone**: Para o Web Push funcionar, o app **precisa estar instalado** na tela inicial. Sem isso, as notificações não chegam no iOS.

---

## 7. Primeira utilização

1. **Criar conta**: Abra o app e crie uma conta com e-mail e senha.
2. **Criar família**: Dê um nome para a família. Você será o administrador.
3. **Configurar perfil**: Vá em **Ajustes** e configure:
   - Nome
   - Horários do dia
   - Antecedência dos lembretes
4. **Ativar notificações**: Em **Ajustes**, toque em **Ativar notificações neste aparelho** e permita no navegador.
5. **Convidar a família**: Em **Ajustes → Família**, toque em **Convidar** e compartilhe o código ou link.
6. **Criar categorias**: Em **Ajustes → Categorias**, crie as categorias que fazem sentido para sua família (ex. Trabalho, Estudos, Exercício, Lazer).
7. **Adicionar atividades**: Na tela principal, toque em **+** e crie sua primeira atividade.

Pronto! O Planner está configurado e pronto para uso.

---

## Resolução de problemas

### Notificações não chegam no celular

- **Verifique a permissão**: Vá nas configurações do navegador/aparelho e confirme que as notificações estão permitidas para o site.
- **iPhone**: O app precisa estar instalado na tela inicial. Sem isso, o Web Push não funciona no iOS.
- **VAPID**: Confirme que `VITE_VAPID_PUBLIC_KEY` está no `.env` e que os secrets `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT` estão configurados na função `lembretes`.
- **Cron**: Verifique se o cron está ativo:
  ```sql
  select * from cron.job where jobname = 'planner-lembretes';
  ```

### Google Agenda não sincroniza

- **Credenciais OAuth**: Verifique se o `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` estão corretos.
- **Redirect URI**: Confirme que a URL de redirecionamento configurada no Google Cloud Console está **exatamente igual** à do `.env` (`VITE_GOOGLE_REDIRECT_URI`).
- **Function**: Verifique se a função `google-sync` foi feita deploy:
  ```bash
  npx supabase functions list
  ```
- **Logs**: Confira os logs da função no painel do Supabase (**Edge Functions → google-sync → Logs**).

### Erros de autenticação no Supabase

- **Redirect URLs**: Verifique se a URL do app está em **Authentication → URL Configuration → Redirect URLs**.
- **Site URL**: Confirme que o **Site URL** aponta para a URL correta do app.

### Erro "Row Level Security" ou "permission denied"

- **Migrations**: Verifique se **todas** as migrations foram executadas na ordem correta.
- **SQL Editor**: Rode as migrations novamente (são idempotentes; podem ser rodadas múltiplas vezes).

### Edge Function retorna 500

- **Secrets**: Verifique se todos os secrets necessários estão configurados:
  ```bash
  npx supabase secrets list
  ```
- **Logs**: Confira os logs da função no painel do Supabase.

---

## Referências úteis

- [Documentação do Supabase](https://supabase.com/docs)
- [Supabase CLI](https://supabase.com/docs/guides/cli)
- [Web Push (web-push npm)](https://www.npmjs.com/package/web-push)
- [Google Calendar API](https://developers.google.com/calendar/api/guides/overview)
- [Vercel](https://vercel.com/docs)
- [Vite PWA Plugin](https://vite-pwa-org.netlify.app/)

---

Se encontrar problemas não listados aqui, abra uma [issue no GitHub](https://github.com/brunoarpires/planner-pessoal/issues). Boa sorte! 🚀

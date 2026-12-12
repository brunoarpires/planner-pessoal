# Planner Pessoal

Projeto pessoal que comecei nas férias, pela necessidade de ter mais controle do meu tempo — e de um planner em português, com datas **dd/mm/aaaa**, que funcionasse no celular e no computador e pudesse ser compartilhado com a família.

O código está aberto (licença MIT) para quem quiser rodar no próprio ambiente. As telas abaixo usam **dados fictícios**.

## 📚 Documentação

- **[Guia do Usuário](docs/GUIA-DO-USUARIO.pdf)** [(texto)](docs/GUIA-DO-USUARIO.md) — Como usar o app no dia a dia
- **[Instalação e Configuração](docs/INSTALACAO.pdf)** [(texto)](docs/INSTALACAO.md) — Como configurar e publicar o app

---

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

---

## ✨ Principais funcionalidades

- 📅 **Dia:** lista do dia com horário, duração e categorias; criar, editar e apagar atividades
- ✅ **Checklist do fim do dia:** cada item precisa de um status pessoal (não vale só "marcar como feito")
- 🔁 **Recorrência:** diária, semanal, mensal, anual ou a cada X horas, com edição em "só esta" ou "esta e as próximas"
- 👨‍👩‍👧‍👦 **Família:** tarefas compartilhadas com a família inteira ou pessoas escolhidas
- 🏆 **Pontuação e ranking** mensal da família
- 🔔 **Lembretes no celular** (Web Push) e por e-mail (via Google Agenda)
- 📆 **Sincronização com o Google Agenda** (opcional)
- 🔔 **Avisos:** versão nova do app, checklist atrasado, eventos órfãos na Agenda
- 🌙 Tema claro, escuro ou automático; instalável como **PWA**

Veja mais detalhes no **[Guia do Usuário](docs/GUIA-DO-USUARIO.md)**.

---

## 🏗️ Stack técnica

React 19, TypeScript, Vite, Tailwind CSS, Supabase (Auth, Postgres com RLS, Edge Functions em Deno, pg_cron), Web Push (VAPID), API do Google Calendar, vite-plugin-pwa (Workbox).

Veja a **[documentação de instalação](docs/INSTALACAO.md)** para detalhes completos sobre configuração e publicação.

---

## 📝 Novidades

Veja o histórico completo de versões no [CHANGELOG.md](CHANGELOG.md).

**Última versão: v1.5.3 (12/12/2026)**
- Atividade compartilhada que se repete avisa a outra pessoa uma vez só (e não uma vez por data)
- (v1.5.2) Administradores podem configurar, em Ajustes, por quanto tempo a notificação espera quando o celular está sem internet (padrão: 15 minutos)

---

## 📄 Licença

[MIT](LICENSE)

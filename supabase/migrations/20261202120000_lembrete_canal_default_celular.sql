-- Default do canal de lembrete passa a ser celular (push do app).
-- Mantém 'ambos' no CHECK: registros antigos continuam válidos e a Edge Function
-- lembretes / google-sync ainda tratam 'ambos' (push + e-mail do Google Agenda).
-- O valor 'ambos' deixa de ser oferecido na UI.

alter table public.atividades
  alter column lembrete_canal set default 'celular';

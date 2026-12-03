-- Tempo de guarda (TTL) das notificações push quando o aparelho está offline.
-- Valor em minutos, configurável por administradores da família.
-- Default: 15 minutos (900 segundos), comportamento atual.
-- Máximo razoável: 40320 minutos (28 dias), limite usual do protocolo Web Push.

alter table public.familias add column if not exists notificacao_ttl_min int not null default 15 
  check (notificacao_ttl_min between 1 and 40320);

comment on column public.familias.notificacao_ttl_min is 
  'Tempo em minutos que o serviço de push (FCM) mantém a notificação quando o celular está offline. Editável apenas por administradores.';

-- Segurança (auditoria 05/12/2026): reduz a superfície de funções SECURITY DEFINER expostas via /rest/v1/rpc.
-- 1) Funções de trigger não precisam de EXECUTE para ninguém (o gatilho dispara sem checar permissão).
revoke execute on function public.cat_bloquear_em_uso()      from public, anon, authenticated;
revoke execute on function public.compartilhada_antes()      from public, anon, authenticated;
revoke execute on function public.compartilhada_depois()     from public, anon, authenticated;
revoke execute on function public.mover_data()               from public, anon, authenticated;
revoke execute on function public.registrar_exclusao_google() from public, anon, authenticated;
revoke execute on function public.travar_passado()           from public, anon, authenticated;
revoke execute on function public.validar_atividade()        from public, anon, authenticated;
revoke execute on function public.validar_duracao()          from public, anon, authenticated;
revoke execute on function public.proteger_membro()          from public, anon, authenticated;
revoke execute on function public.marcar_sync_google()       from public, anon, authenticated;

-- 2) Funções chamadas só com login (rpc do app e políticas RLS, todas "to authenticated"): tira anon/PUBLIC, mantém authenticated.
revoke execute on function public.excluir_categoria(uuid) from public, anon;
revoke execute on function public.minha_familia()         from public, anon;
revoke execute on function public.sou_admin()             from public, anon;
grant  execute on function public.excluir_categoria(uuid) to authenticated;
grant  execute on function public.minha_familia()         to authenticated;
grant  execute on function public.sou_admin()             to authenticated;

-- 3) search_path fixo (corpo das funções preservado).
alter function public.proteger_membro()    set search_path = public, pg_temp;
alter function public.marcar_sync_google() set search_path = public, pg_temp;

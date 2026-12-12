-- Atividade compartilhada RECORRENTE: um único aviso por série (e não um por ocorrência).
-- Antes: cada ocorrência gerada (horizonte de ~60 dias, e mais uma a cada dia em que o criador abre o app)
-- chamava criar_compartilhada, que enfileirava uma notificação push "compartilhou ... em DD/MM" para cada participante.
-- Agora: criar_compartilhada_rec cria as cópias sem avisar, e avisar_serie_compartilhada envia UM aviso por pessoa
-- (uma vez só, mesmo se for chamada de novo). Compartilhada avulsa (sem série) continua avisando como antes.
-- Esta migration NÃO altera nem apaga dados existentes.

create or replace function public.criar_compartilhada(p_data date, p_hora time, p_titulo text, p_observacao text, p_duracao int,
  p_categoria uuid, p_subcategoria uuid, p_participantes uuid[], p_toda_familia boolean) returns uuid
  language plpgsql security definer set search_path = public as $$
declare v_fam uuid := public.minha_familia(); v_g uuid; v_u uuid; v_nome text; v_eu text; v_soma int; v_lim int; v_falta text := '';
  v_users uuid[];
begin
  if auth.uid() is null or v_fam is null then raise exception 'Faça login e entre em uma família.'; end if;
  if p_toda_familia then select array_agg(user_id) into v_users from public.membros where familia_id = v_fam;
  else v_users := array(select distinct unnest(coalesce(p_participantes, '{}') || auth.uid())); end if;
  if exists (select 1 from unnest(v_users) u where not exists (select 1 from public.membros m where m.user_id = u and m.familia_id = v_fam)) then
    raise exception 'Participante fora da sua família.'; end if;
  if coalesce(array_length(v_users, 1), 0) < 2 then raise exception 'Escolha pelo menos mais uma pessoa para compartilhar.'; end if;
  -- limite do dia de cada um (mensagem com nomes)
  foreach v_u in array v_users loop
    select nome, horas_dia * 60 into v_nome, v_lim from public.membros where user_id = v_u;
    select coalesce(sum(duracao_min), 0) into v_soma from public.atividades where user_id = v_u and data = p_data;
    if v_soma + p_duracao > v_lim then v_falta := v_falta || case when v_falta = '' then '' else ', ' end || v_nome || ' (restam ' || greatest(v_lim - v_soma, 0) || ' min)'; end if;
  end loop;
  if v_falta <> '' then raise exception 'Não cabe no dia de: %. Desmarque essas pessoas ou reduza o tempo.', v_falta; end if;

  insert into public.atividade_grupos (familia_id, criador, toda_familia) values (v_fam, auth.uid(), coalesce(p_toda_familia, false)) returning id into v_g;
  perform set_config('planner.compartilhar', '1', true);
  foreach v_u in array v_users loop
    insert into public.atividades (user_id, data, hora, titulo, observacao, duracao_min, categoria_id, subcategoria_id, grupo_id)
      values (v_u, p_data, p_hora, trim(p_titulo), nullif(p_observacao, ''), p_duracao, p_categoria, p_subcategoria, v_g);
  end loop;
  perform set_config('planner.compartilhar', '0', true);
  -- Ocorrência de série: o aviso é único e sai de avisar_serie_compartilhada (flag local à transação).
  if coalesce(current_setting('planner.sem_aviso', true), '') <> '1' then
    select nome into v_eu from public.membros where user_id = auth.uid();
    insert into public.notificacoes (user_id, titulo, corpo)
      select u, '👥 Atividade compartilhada', v_eu || ' compartilhou "' || trim(p_titulo) || '" em ' || to_char(p_data, 'DD/MM') || coalesce(' às ' || to_char(p_hora, 'HH24:MI'), '')
      from unnest(v_users) u where u <> auth.uid();
  end if;
  return v_g;
end $$;
revoke execute on function public.criar_compartilhada from public, anon;
grant execute on function public.criar_compartilhada to authenticated;

create or replace function public.criar_compartilhada_rec(p_data date, p_hora time, p_titulo text, p_observacao text, p_duracao int,
  p_categoria uuid, p_subcategoria uuid, p_participantes uuid[], p_toda_familia boolean, p_rec uuid) returns uuid
  language plpgsql security definer set search_path = public as $$
declare v_g uuid;
begin
  if not exists (select 1 from public.recorrencias where id = p_rec and criador = auth.uid() and ativo) then
    raise exception 'Série encerrada ou sem permissão.'; end if;
  perform set_config('planner.sem_aviso', '1', true);
  v_g := public.criar_compartilhada(p_data, p_hora, p_titulo, p_observacao, p_duracao, p_categoria, p_subcategoria, p_participantes, p_toda_familia);
  perform set_config('planner.sem_aviso', '0', true);
  update public.atividades set recorrencia_id = p_rec where grupo_id = v_g; -- mesma transação: nunca fica cópia solta
  return v_g;
end $$;
revoke execute on function public.criar_compartilhada_rec from public, anon;
grant execute on function public.criar_compartilhada_rec to authenticated;

-- Um aviso por pessoa para a série inteira. Só o criador chama; cada pessoa recebe no máximo uma vez por série.
create or replace function public.avisar_serie_compartilhada(p_rec uuid) returns int
  language plpgsql security definer set search_path = public as $$
declare r public.recorrencias; v_eu text; v_quando text; v_n int := 0; v_u uuid; v_txt text;
begin
  select * into r from public.recorrencias where id = p_rec and criador = auth.uid() and ativo;
  if r.id is null then return 0; end if;
  select nome into v_eu from public.membros where user_id = auth.uid();
  v_quando := case r.tipo
    when 'horas' then case when coalesce(r.intervalo, 1) = 1 then 'repete a cada hora' else 'repete a cada ' || r.intervalo || ' horas' end
    when 'diaria' then case when coalesce(r.intervalo, 1) = 1 then 'repete diariamente' else 'repete a cada ' || r.intervalo || ' dias' end
    when 'semanal' then case when coalesce(r.intervalo, 1) = 1 then 'repete semanalmente' else 'repete a cada ' || r.intervalo || ' semanas' end
    when 'mensal' then case when coalesce(r.intervalo, 1) = 1 then 'repete mensalmente' else 'repete a cada ' || r.intervalo || ' meses' end
    when 'anual' then case when coalesce(r.intervalo, 1) = 1 then 'repete anualmente' else 'repete a cada ' || r.intervalo || ' anos' end
    else 'repete' end;
  v_txt := v_eu || ' compartilhou "' || trim(r.modelo->>'titulo') || '" (' || v_quando || ')'
    || ' a partir de ' || to_char(r.data_inicio, 'DD/MM') || coalesce(' às ' || nullif(r.hora, ''), '');
  for v_u in select distinct user_id from public.atividades where recorrencia_id = r.id and user_id <> auth.uid() loop
    -- chave única: não repete o aviso desta série para a mesma pessoa
    insert into public.lembretes_enviados (chave) values ('serie:' || r.id || ':' || v_u) on conflict do nothing;
    if found then
      insert into public.notificacoes (user_id, titulo, corpo) values (v_u, '👥 Atividade compartilhada', v_txt);
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;
revoke execute on function public.avisar_serie_compartilhada from public, anon;
grant execute on function public.avisar_serie_compartilhada to authenticated;

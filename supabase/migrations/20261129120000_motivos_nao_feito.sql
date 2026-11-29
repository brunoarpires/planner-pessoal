-- Reclassifica os motivos do checklist: "não realizada" e "como foi" (feita).
-- Chaves novas recebem a pontuação nova. Chaves legadas mantêm os pontos
-- históricos, para o ranking mensal não mudar retroativamente.
-- A opção nova "Sem disposição" usa a chave falta_disposicao (-4); a chave
-- legada sem_disposicao permanece -5. O comentário (status_texto) deixa de
-- ser obrigatório: o motivo escolhido já explica o porquê.

alter table public.atividades drop constraint if exists atividades_motivo_nao_feito_check;
alter table public.atividades add constraint atividades_motivo_nao_feito_check
  check (motivo_nao_feito is null or motivo_nao_feito in (
    'esqueci', 'falta_disposicao', 'tempo_insuficiente', 'imprevisto', 'mudanca_plano',
    'falta_tempo', 'sem_disposicao', 'mudou_plano'
  ));

alter table public.atividades drop constraint if exists atividades_motivo_nao_feito;
alter table public.atividades add constraint atividades_motivo_nao_feito
  check (resultado is distinct from 'nao_feito' or motivo_nao_feito is not null);

alter table public.atividades drop constraint if exists atividades_status_pessoal_check;
alter table public.atividades add constraint atividades_status_pessoal_check
  check (status_pessoal is null or status_pessoal in (
    'fiz_bem', 'com_esforco', 'com_atraso', 'com_ajuda', 'parcial', 'nao_fiz'
  ));

alter table public.atividades drop column pontos;
alter table public.atividades add column pontos int generated always as (
  case
    when resultado = 'nao_feito' then
      case motivo_nao_feito
        when 'esqueci' then -5
        when 'falta_disposicao' then -4
        when 'sem_disposicao' then -5
        when 'tempo_insuficiente' then -3
        when 'imprevisto' then -1
        when 'mudanca_plano' then -2
        when 'falta_tempo' then -5
        when 'mudou_plano' then -2
        else -5
      end
    else
      case
        when feito then
          case status_pessoal
            when 'fiz_bem' then 15
            when 'com_esforco' then 13
            when 'com_atraso' then 12
            when 'com_ajuda' then 11
            when 'parcial' then 10
            else 10
          end
        else (case when status_pessoal = 'fiz_bem' then 5 else 0 end)
      end
  end
) stored;

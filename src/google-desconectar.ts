/** Decisão pura da desconexão da Google Agenda (espelhada em supabase/functions/google-sync). Sem I/O. */
export type EventoAgendaRef = {
  id?: string
  status?: string
  extendedProperties?: { private?: { plannerId?: string } }
}

export type FalhaRemocao = { id: string; titulo?: string; erro: string }

/**
 * Junta os ids de eventos que o Planner criou: mapeamento em atividades,
 * fila de exclusões e eventos da Agenda com a marca privada plannerId.
 * Eventos pessoais (sem a marca e sem id guardado pelo app) ficam de fora.
 */
export function idsEventosDoPlannerParaRemover(opts: {
  idsNasAtividades?: Array<string | null | undefined>
  idsNasExclusoes?: Array<string | null | undefined>
  eventosNaAgenda?: EventoAgendaRef[]
}): string[] {
  const ids = new Set<string>()
  for (const id of opts.idsNasAtividades ?? []) if (id) ids.add(id)
  for (const id of opts.idsNasExclusoes ?? []) if (id) ids.add(id)
  for (const e of opts.eventosNaAgenda ?? []) {
    const plannerId = e.extendedProperties?.private?.plannerId
    if (e.status === 'cancelled' || !plannerId || !e.id) continue
    ids.add(e.id)
  }
  return [...ids]
}

/** Texto quando não dá para obter um access token (expirou ou foi revogado). */
export function mensagemFalhaAcessoAgenda(erro: string): string {
  const base = erro.trim() || 'Não foi possível acessar a Google Agenda.'
  return `${base} Os eventos que o Planner criou podem ter ficado na sua agenda (com os lembretes). Reconecte e tente desconectar de novo, ou desconecte mantendo os eventos.`
}

/** Texto quando parte das exclusões na Agenda falhou. A conta permanece conectada para nova tentativa. */
export function mensagemRemocaoParcial(removidos: number, erros: number): string {
  return `Removemos ${removidos} evento(s) do Planner, mas ${erros} falharam. A conta continua conectada para você tentar de novo. Os eventos restantes podem ainda estar na agenda, com os lembretes.`
}

/** Textos visíveis no fluxo de desconectar e remover eventos. */
export const AVISO_REMOVENDO = 'Removendo eventos do Planner da sua agenda…'
export const AVISO_SUCESSO_REMOVER = 'Eventos removidos e conta desconectada'

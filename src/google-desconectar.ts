/** Decisão pura da desconexão da Google Agenda (espelhada em supabase/functions/google-sync). Sem I/O. */
export type EventoAgendaRef = {
  id?: string
  status?: string
  recurringEventId?: string
  extendedProperties?: { private?: { plannerId?: string } }
}

export type FalhaRemocao = { id: string; titulo?: string; erro: string }

/** Id a apagar: o evento mestre da série, se houver, senão o próprio id. */
export function idEventoParaExcluir(e: { id?: string; recurringEventId?: string }): string | undefined {
  return e.recurringEventId || e.id || undefined
}

/**
 * Junta os ids de eventos que o Planner criou: mapeamento em atividades,
 * fila de exclusões e eventos da Agenda com a marca privada plannerId.
 * Eventos pessoais (sem a marca e sem id guardado pelo app) ficam de fora.
 * Instâncias de série entram só pelo id mestre, para não apagar a mesma série centenas de vezes.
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
    if (e.status === 'cancelled' || !plannerId) continue
    const id = idEventoParaExcluir(e)
    if (id) ids.add(id)
  }
  return [...ids]
}

export const TAMANHO_LOTE_DESCONECTAR = 20
export const DIAS_VARREDURA_DESCONECTAR = 800
export const TAMANHO_JANELA_VARREDURA = 200

/** Fatias de datas para listar a Agenda sem estourar o tempo da function. */
export function janelasDeVarredura(hoje: string, diasAtras: number, diasAfrente: number, tamanho: number): Array<{ inicio: string; termino: string }> {
  const soma = (d: string, n: number) => {
    const x = new Date(d + 'T12:00:00Z')
    x.setUTCDate(x.getUTCDate() + n)
    return x.toISOString().slice(0, 10)
  }
  const janelas: Array<{ inicio: string; termino: string }> = []
  const inicio = soma(hoje, -Math.max(0, diasAtras))
  const fim = soma(hoje, Math.max(0, diasAfrente))
  const passo = Math.max(1, tamanho)
  let cursor = inicio
  while (cursor < fim) {
    const prox = soma(cursor, passo)
    janelas.push({ inicio: cursor, termino: prox < fim ? prox : fim })
    cursor = prox
  }
  return janelas
}

export function particionarEmLotes<T>(itens: T[], tamanho: number): T[][] {
  const n = Math.max(1, tamanho)
  const lotes: T[][] = []
  for (let i = 0; i < itens.length; i += n) lotes.push(itens.slice(i, i + n))
  return lotes
}

export function percentualRemocao(feitos: number, total: number): number {
  if (total <= 0) return 100
  return Math.min(100, Math.max(0, Math.round((feitos / total) * 100)))
}

export function textoProgressoRemocao(feitos: number, total: number): string {
  if (total <= 0) return 'Nenhum evento do Planner para remover'
  const n = Math.min(feitos, total)
  const ev = total === 1 ? 'evento' : 'eventos'
  return `${n} de ${total} ${ev} (${percentualRemocao(n, total)}%)`
}

/** Texto quando não dá para obter um access token (expirou ou foi revogado). */
export function mensagemFalhaAcessoAgenda(erro: string): string {
  const base = erro.trim() || 'Não foi possível acessar a Google Agenda.'
  return `${base} Os eventos que o Planner criou podem ter ficado na sua agenda (com os lembretes). Reconecte e tente desconectar de novo, ou desconecte mantendo os eventos.`
}

/** Texto quando parte das exclusões na Agenda falhou. A conta permanece conectada para nova tentativa. */
export function mensagemRemocaoParcial(removidos: number, erros: number, total?: number): string {
  const de = typeof total === 'number' ? ` de ${total}` : ''
  return `Removemos ${removidos}${de} evento(s) do Planner, mas ${erros} falharam. A conta continua conectada para você tentar de novo. Os eventos restantes podem ainda estar na agenda, com os lembretes.`
}

/** Interrupção (timeout, rede, non-2xx) no meio da remoção. */
export function mensagemErroInterrompido(opts: { removidos?: number; total?: number; bruto?: string } = {}): string {
  const removidos = opts.removidos ?? 0
  const total = opts.total
  let quantos: string
  if (removidos > 0 && typeof total === 'number' && total > 0) {
    quantos = ` Já removemos ${removidos} de ${total} evento(s).`
  } else if (removidos > 0) {
    quantos = ` Já removemos ${removidos} evento(s).`
  } else if (typeof total === 'number' && total > 0) {
    quantos = ` Ainda não foi possível confirmar a remoção dos ${total} evento(s).`
  } else {
    quantos = ' Não foi possível confirmar quantos eventos já tinham sido apagados.'
  }
  return `A remoção foi interrompida (o servidor demorou demais ou a conexão caiu). A conta continua conectada.${quantos} Você pode tentar de novo — o que já saiu da agenda não é removido outra vez.`
}

export function ehErroHttpOuTimeout(erro: string): boolean {
  return /non-2xx|failed to send a request to the edge function|timed? out|timeout|networkerror|failed to fetch|load failed/i.test(erro)
}

export function mensagemErroDesconectar(erro: string, opts: { removidos?: number; total?: number } = {}): string {
  const bruto = (erro || '').trim()
  if (ehErroHttpOuTimeout(bruto)) return mensagemErroInterrompido({ ...opts, bruto })
  if (/rateLimitExceeded|rate limit|quota|usageLimits|429/i.test(bruto)) {
    const base = 'A Google Agenda pediu para esperar (muitas requisições no momento). A conta continua conectada.'
    const extra = (opts.removidos ?? 0) > 0
      ? ` Já removemos ${opts.removidos}${typeof opts.total === 'number' ? ` de ${opts.total}` : ''} evento(s). Tente de novo em instantes.`
      : ' Tente de novo em instantes.'
    return base + extra
  }
  return bruto || 'Não foi possível concluir a desconexão. A conta continua conectada.'
}

export function mensagemSucessoRemover(removidos: number): string {
  if (removidos <= 0) return 'Pronto! Nenhum evento do Planner para remover. Conta desconectada'
  if (removidos === 1) return 'Pronto! 1 evento removido e conta desconectada'
  return `Pronto! ${removidos} eventos removidos e conta desconectada`
}

export function precisaReconectarGoogle(erro: string | null | undefined): boolean {
  if (!erro) return false
  return /expirou|invalid_grant|revogado|removido\. Conecte|401\b|não autorizado|unauthorized/i.test(erro)
}

/** Textos visíveis no fluxo de desconectar e remover eventos. */
export const AVISO_LOCALIZANDO = 'Localizando eventos do Planner na sua agenda…'
export const AVISO_REMOVENDO = 'Removendo eventos do Planner da sua agenda…'
export const AVISO_SUCESSO_REMOVER = 'Eventos removidos e conta desconectada'

export class ErroDesconectar extends Error {
  removidos: number
  total: number
  idsPendentes: string[]
  constructor(mensagem: string, opts: { removidos?: number; total?: number; idsPendentes?: string[] } = {}) {
    super(mensagem)
    this.name = 'ErroDesconectar'
    this.removidos = opts.removidos ?? 0
    this.total = opts.total ?? 0
    this.idsPendentes = opts.idsPendentes ?? []
  }
}

/** sessionStorage: a pessoa clicou em Conectar (ou no fluxo só para limpar). */
export const CHAVE_CONECTAR_GOOGLE = 'planner_google_conectar'
export const CHAVE_CONECTAR_SO_LIMPAR = 'planner_google_conectar_limpar'
export const CHAVE_INICIAR_LIMPEZA_GOOGLE = 'planner_google_iniciar_limpeza'

export type ResultadoGuardarToken = 'ok' | 'recusado' | 'limpar' | 'sem_token'

export function deveSincronizarAposGuardarToken(r: ResultadoGuardarToken): boolean {
  return r === 'ok'
}

export function mensagemContaAindaConectada(removidos = 0, total = 0): string {
  const progresso = total > 0 ? ` Removemos ${removidos} de ${total} evento(s).` : ''
  return `Os eventos do Planner podem ter sido removidos, mas a conta ainda aparece conectada.${progresso} Tente desconectar de novo. A sincronização permanece pausada para não recriar o que já saiu.`
}

export const AVISO_SYNC_PAUSADO = 'A sincronização com a Agenda está pausada enquanto removemos os eventos. Continue a remoção ou volte a sincronizar se quiser manter a conta conectada.'
export const AVISO_CONECTAR_SO_LIMPAR = 'Ainda há eventos do Planner na Agenda? Reconectar só para removê-los e desconectar'

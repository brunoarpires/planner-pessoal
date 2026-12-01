// Google Agenda: login/conexão no app; a sincronização roda no servidor (Edge Function google-sync)
// com o refresh token guardado de forma privada — não precisa reconectar.
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import {
  mensagemErroDesconectar, mensagemRemocaoParcial, mensagemContaAindaConectada, particionarEmLotes, janelasDeVarredura, ErroDesconectar,
  TAMANHO_LOTE_DESCONECTAR, DIAS_VARREDURA_DESCONECTAR, TAMANHO_JANELA_VARREDURA,
  CHAVE_CONECTAR_GOOGLE, CHAVE_CONECTAR_SO_LIMPAR, type ResultadoGuardarToken,
} from './google-desconectar'

export const ESCOPO = 'https://www.googleapis.com/auth/calendar.events'
const opcoes = () => ({ scopes: ESCOPO, redirectTo: location.origin + '/', queryParams: { access_type: 'offline', prompt: 'consent' } })

export async function entrarComGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: opcoes() })
  if (error) throw error
}
async function iniciarOAuthGoogle() {
  const { data } = await supabase.auth.getUser()
  const temGoogle = data.user?.identities?.some((i) => i.provider === 'google')
  const { error } = temGoogle ? await supabase.auth.signInWithOAuth({ provider: 'google', options: opcoes() }) : await supabase.auth.linkIdentity({ provider: 'google', options: opcoes() })
  if (error) throw error
}
/** Logado por e-mail: vincula a conta Google (precisa de "Allow manual linking" no Supabase). */
export async function conectarGoogle() {
  sessionStorage.setItem(CHAVE_CONECTAR_GOOGLE, '1')
  sessionStorage.removeItem(CHAVE_CONECTAR_SO_LIMPAR)
  await iniciarOAuthGoogle()
}
/** Reconecta só para apagar eventos do Planner e desconectar de novo — não volta a enviar atividades. */
export async function conectarGoogleParaLimpar() {
  sessionStorage.setItem(CHAVE_CONECTAR_GOOGLE, '1')
  sessionStorage.setItem(CHAVE_CONECTAR_SO_LIMPAR, '1')
  await iniciarOAuthGoogle()
}

/** Logo após o login com Google o Supabase entrega o refresh token: guardamos no servidor. */
export async function guardarRefreshToken(s: Session | null): Promise<ResultadoGuardarToken> {
  const rt = s?.provider_refresh_token
  if (!rt) return 'sem_token'
  const soLimpar = sessionStorage.getItem(CHAVE_CONECTAR_SO_LIMPAR) === '1'
  const forcar = sessionStorage.getItem(CHAVE_CONECTAR_GOOGLE) === '1' || soLimpar
  sessionStorage.removeItem(CHAVE_CONECTAR_GOOGLE)
  sessionStorage.removeItem(CHAVE_CONECTAR_SO_LIMPAR)
  const { error } = await supabase.rpc('salvar_google_token', { p_refresh: rt, p_forcar: forcar, p_so_limpar: soLimpar })
  if (error) return 'recusado'
  if (soLimpar) return 'limpar'
  const st = await statusGoogle()
  if (!st.conectado) return 'recusado'
  return 'ok'
}

export async function retomarSyncGoogle() {
  const { error } = await supabase.rpc('retomar_sync_google')
  if (error) throw new Error(error.message)
}

let emAndamento: Promise<unknown> | null = null
let agendado: ReturnType<typeof setTimeout> | undefined
/** Sincroniza agora (evita chamadas em paralelo). */
export function sincronizarGoogle(): Promise<unknown> {
  if (!emAndamento) emAndamento = supabase.functions.invoke('google-sync', { body: {} }).catch(() => null).finally(() => { emAndamento = null })
  return emAndamento
}
/** Sincroniza alguns segundos depois de uma edição (agrupa várias edições). */
export function sincronizarEmBreve(ms = 3000) { clearTimeout(agendado); agendado = setTimeout(sincronizarGoogle, ms) }

export interface StatusGoogle { conectado: boolean; conectado_em: string | null; ultimo_sync: string | null; erro: string | null; desconectando?: boolean }
export async function statusGoogle(): Promise<StatusGoogle> {
  const { data } = await supabase.rpc('status_google')
  const s = (data?.[0] as StatusGoogle) ?? { conectado: false, conectado_em: null, ultimo_sync: null, erro: null, desconectando: false }
  return { ...s, desconectando: !!s.desconectando }
}
export interface ResultadoDesconectar {
  acao: 'desconectar'
  etapa?: 'listar' | 'remover' | 'finalizar'
  manterEventos: boolean
  desconectado: boolean
  ids?: string[]
  encontrados?: number
  removidos?: number
  erros?: number
  falhas?: Array<{ id: string; titulo: string; erro: string }>
  eventos_podem_permanecer?: boolean
  erro?: string
}

export type ProgressoDesconectar = { fase: 'localizando' | 'removendo' | 'finalizando'; feitos: number; total: number; janela?: number; janelas?: number }

/**
 * Desconecta a Agenda. Com removerEventos, o app primeiro lista os eventos do
 * Planner, apaga em lotes (com progresso) e só então remove o token.
 * Sem remover, equivale ao comportamento antigo (eventos ficam na Agenda).
 */
export async function desconectarGoogle(opts: {
  removerEventos?: boolean
  onProgresso?: (p: ProgressoDesconectar) => void
  idsPendentes?: string[]
  jaRemovidos?: number
} = {}): Promise<ResultadoDesconectar> {
  const removerEventos = opts.removerEventos !== false
  if (!removerEventos) {
    const { error } = await supabase.rpc('desconectar_google')
    if (error) throw new Error(error.message)
    return { acao: 'desconectar', manterEventos: true, desconectado: true }
  }
  return desconectarRemovendoEmLotes(opts)
}

async function chamarDesconectar(corpo: Record<string, unknown>, ctx: { removidos?: number; total?: number } = {}): Promise<ResultadoDesconectar> {
  try {
    const { data, error } = await supabase.functions.invoke('google-sync', { body: { acao: 'desconectar', ...corpo } })
    if (error) throw new Error(error.message)
    if (data && data.ok === false && data.erro) throw new Error(String(data.erro))
    const r = data?.resultado as ResultadoDesconectar | undefined
    if (!r) throw new Error('Resposta inválida da sincronização.')
    if (r.acao !== 'desconectar') {
      throw new Error('A remoção dos eventos na Agenda ainda não está publicada no servidor. Publique a função google-sync desta versão primeiro. A conta não foi desconectada.')
    }
    if (r.erro && !r.desconectado && r.etapa !== 'remover') throw new Error(String(r.erro))
    return r
  } catch (e) {
    throw new Error(mensagemErroDesconectar((e as Error).message, ctx))
  }
}

async function desconectarRemovendoEmLotes(opts: {
  onProgresso?: (p: ProgressoDesconectar) => void
  idsPendentes?: string[]
  jaRemovidos?: number
}): Promise<ResultadoDesconectar> {
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
  let ids: string[]
  let removidos = opts.jaRemovidos ?? 0
  if (opts.idsPendentes && opts.idsPendentes.length > 0) {
    ids = [...new Set(opts.idsPendentes)]
  } else {
    const janelas = janelasDeVarredura(hoje, DIAS_VARREDURA_DESCONECTAR, DIAS_VARREDURA_DESCONECTAR, TAMANHO_JANELA_VARREDURA)
    const juntos = new Set<string>()
    for (let i = 0; i < janelas.length; i++) {
      opts.onProgresso?.({ fase: 'localizando', feitos: 0, total: 0, janela: i + 1, janelas: janelas.length })
      const r = await chamarDesconectar({ etapa: 'listar', inicio: janelas[i].inicio, termino: janelas[i].termino })
      for (const id of r.ids ?? []) juntos.add(id)
    }
    ids = [...juntos]
    removidos = 0
  }

  const total = ids.length + removidos
  if (ids.length === 0) {
    opts.onProgresso?.({ fase: 'finalizando', feitos: removidos, total: removidos })
    const fim = await chamarDesconectar({ etapa: 'finalizar' }, { removidos, total: total || removidos })
    if (fim.erro && !fim.desconectado) throw new Error(mensagemErroDesconectar(String(fim.erro), { removidos, total }))
    if (!fim.desconectado) throw new ErroDesconectar(mensagemContaAindaConectada(removidos, total || removidos), { removidos, total: total || removidos, idsPendentes: [] })
    const st = await statusGoogle()
    if (st.conectado) throw new ErroDesconectar(mensagemContaAindaConectada(removidos, total || removidos), { removidos, total: total || removidos, idsPendentes: [] })
    return { ...fim, encontrados: total, removidos, desconectado: true }
  }

  let erros = 0
  const falhas: Array<{ id: string; titulo: string; erro: string }> = []
  const lotes = particionarEmLotes(ids, TAMANHO_LOTE_DESCONECTAR)
  for (let i = 0; i < lotes.length; i++) {
    const lote = lotes[i]
    const pendentesApos = () => lotes.slice(i).flat()
    opts.onProgresso?.({ fase: 'removendo', feitos: removidos, total })
    try {
      const r = await chamarDesconectar({ etapa: 'remover', ids: lote }, { removidos, total })
      removidos += r.removidos ?? 0
      erros += r.erros ?? 0
      if (r.falhas) falhas.push(...r.falhas)
      if (r.erro && (r.erros ?? 0) > 0) {
        const falharam = new Set((r.falhas ?? []).map((f) => f.id))
        const resto = [...lote.filter((id) => falharam.has(id)), ...lotes.slice(i + 1).flat()]
        opts.onProgresso?.({ fase: 'removendo', feitos: removidos, total })
        throw new ErroDesconectar(mensagemErroDesconectar(String(r.erro), { removidos, total }), { removidos, total, idsPendentes: resto })
      }
    } catch (e) {
      if (e instanceof ErroDesconectar) throw e
      throw new ErroDesconectar(mensagemErroDesconectar((e as Error).message, { removidos, total }), {
        removidos,
        total,
        idsPendentes: pendentesApos(),
      })
    }
  }

  opts.onProgresso?.({ fase: 'finalizando', feitos: removidos, total })
  if (erros) throw new ErroDesconectar(mensagemRemocaoParcial(removidos, erros, total), { removidos, total, idsPendentes: falhas.map((f) => f.id) })
  try {
    const fim = await chamarDesconectar({ etapa: 'finalizar' }, { removidos, total })
    if (fim.erro && !fim.desconectado) throw new Error(mensagemErroDesconectar(String(fim.erro), { removidos, total }))
    if (!fim.desconectado) throw new ErroDesconectar(mensagemContaAindaConectada(removidos, total), { removidos, total, idsPendentes: [] })
    const st = await statusGoogle()
    if (st.conectado) throw new ErroDesconectar(mensagemContaAindaConectada(removidos, total), { removidos, total, idsPendentes: [] })
    return { ...fim, encontrados: total, removidos, erros: 0, falhas, desconectado: true }
  } catch (e) {
    if (e instanceof ErroDesconectar) throw e
    throw new ErroDesconectar(mensagemErroDesconectar((e as Error).message, { removidos, total }), { removidos, total, idsPendentes: [] })
  }
}


export interface EventoGoogle { event_id: string; data: string; hora: string | null; hora_fim: string | null; titulo: string }
export async function eventosDoDia(data: string): Promise<EventoGoogle[]> {
  const { data: r } = await supabase.from('eventos_google').select('*').eq('data', data).order('hora', { nullsFirst: true })
  return (r ?? []) as EventoGoogle[]
}

export type MotivoOrfao = 'atividade_ausente' | 'duplicata_com_canonico'
export interface OrfaoGoogle {
  id: string
  plannerId: string
  titulo: string
  data: string | null
  hora: string | null
  motivo: MotivoOrfao
}
export interface ResultadoOrfaos {
  acao?: 'listarOrfaos' | 'limparOrfaos'
  encontrados: number
  orfaos: OrfaoGoogle[]
  orfaos_removidos: number
  erros: number
  falhas?: Array<{ id: string; titulo: string; erro: string }>
}

async function chamarOrfaos(acao: 'listarOrfaos' | 'limparOrfaos'): Promise<ResultadoOrfaos> {
  const { data, error } = await supabase.functions.invoke('google-sync', { body: { acao } })
  if (error) throw new Error(error.message)
  if (data && data.ok === false && data.erro) throw new Error(String(data.erro))
  const r = data?.resultado
  if (!r) throw new Error('Resposta inválida da sincronização.')
  if (r.erro) throw new Error(String(r.erro))
  // Só aceita a forma nova (v11+). A v10 publicada ignora `acao` e faria um sync comum.
  if (r.acao !== acao || !Array.isArray(r.orfaos)) {
    throw new Error('A limpeza manual ainda não está publicada no servidor. Publique a função google-sync desta versão primeiro.')
  }
  return r as ResultadoOrfaos
}

/** Varredura só de leitura: eventos do app sem atividade correspondente (ou duplicata real). */
export function listarOrfaosGoogle() { return chamarOrfaos('listarOrfaos') }
/** Revarre com as mesmas regras e remove só os órfãos confirmados. */
export function limparOrfaosGoogle() { return chamarOrfaos('limparOrfaos') }

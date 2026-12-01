import { haNovaVersao, NOVIDADES_APP, VERSAO_APP, type InfoVersao } from './versao.js'

export const AVISO_ATUALIZACAO_SW =
  'Há uma versão nova do Planner. Toque em Atualizar agora para carregar as novidades. Seus dados e o login continuam como estão.'

export const INTERVALO_CHECAGEM_MS = 5 * 60 * 1000

export type EstadoAtualizacao = { publicada: InfoVersao | null; swAguardando: boolean }

export type DepsAplicarAtualizacao = {
  caches?: { keys: () => Promise<string[]>; delete: (k: string) => Promise<boolean> }
  getRegistration?: () => Promise<{ waiting?: { postMessage: (m: unknown) => void } | null } | undefined>
  recarregar?: () => void
}

export type DepsDetector = {
  buscar?: () => Promise<InfoVersao | null>
  checarSW?: () => Promise<boolean>
  intervaloMs?: number
  doc?: { visibilityState: string; addEventListener: (t: string, f: () => void) => void; removeEventListener: (t: string, f: () => void) => void }
  win?: { addEventListener: (t: string, f: () => void) => void; removeEventListener: (t: string, f: () => void) => void }
}

function envVite(chave: string): string | undefined {
  try {
    const env = (import.meta as { env?: Record<string, unknown> }).env
    const v = env?.[chave]
    return typeof v === 'string' && v.trim() ? v.trim() : undefined
  } catch {
    return undefined
  }
}

export const VERSAO_INSTALADA: InfoVersao = {
  versao: envVite('VITE_APP_VERSION') ?? VERSAO_APP,
  buildId: envVite('VITE_BUILD_ID') ?? VERSAO_APP,
  novidades: NOVIDADES_APP,
}

export function infoFallbackSW(): InfoVersao {
  return { versao: 'nova', buildId: 'sw', novidades: AVISO_ATUALIZACAO_SW }
}

export function deveExibirAvisoAtualizacao(
  instalada: Pick<InfoVersao, 'versao' | 'buildId'>,
  publicada: InfoVersao | null,
  swAguardando = false,
): boolean {
  if (haNovaVersao(instalada, publicada)) return true
  // Service worker esperando só gera aviso se ainda não deu para ler o version.json.
  // Se a versão publicada já é a instalada, o aviso não aparece — depois de atualizar
  // e recarregar, instalada == publicada e o aviso some sozinho.
  if (swAguardando && !publicada) return true
  return false
}

export function infoParaAviso(
  instalada: Pick<InfoVersao, 'versao' | 'buildId'>,
  publicada: InfoVersao | null,
  swAguardando = false,
): InfoVersao | null {
  if (!deveExibirAvisoAtualizacao(instalada, publicada, swAguardando)) return null
  return publicada ?? infoFallbackSW()
}

export function lerInfoVersao(j: unknown): InfoVersao | null {
  if (!j || typeof j !== 'object') return null
  const o = j as Record<string, unknown>
  if (typeof o.versao !== 'string' || !o.versao.trim()) return null
  if (typeof o.buildId !== 'string' || !o.buildId.trim()) return null
  return {
    versao: o.versao.trim(),
    buildId: o.buildId.trim(),
    novidades: typeof o.novidades === 'string' && o.novidades.trim() ? o.novidades.trim() : AVISO_ATUALIZACAO_SW,
    publicadoEm: typeof o.publicadoEm === 'string' ? o.publicadoEm : undefined,
  }
}

export async function buscarVersaoPublicada(fetchImpl?: typeof fetch): Promise<InfoVersao | null> {
  const f = fetchImpl ?? (typeof fetch !== 'undefined' ? fetch : undefined)
  if (!f) return null
  try {
    const r = await f(`/version.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!r.ok) return null
    return lerInfoVersao(await r.json())
  } catch {
    return null
  }
}

export async function checarServiceWorkerAguardando(
  getRegistration?: () => Promise<{ update?: () => Promise<unknown>; waiting?: unknown } | undefined>,
): Promise<boolean> {
  try {
    const get = getRegistration ?? (() => (typeof navigator !== 'undefined' && navigator.serviceWorker
      ? navigator.serviceWorker.getRegistration()
      : Promise.resolve(undefined)))
    const reg = await get()
    if (!reg) return false
    await reg.update?.()
    return Boolean(reg.waiting)
  } catch {
    return false
  }
}

/**
 * Ativa o service worker que está esperando, limpa só o Cache Storage do app
 * e recarrega. Não mexe em localStorage nem no IndexedDB (login e dados locais).
 */
export async function aplicarAtualizacao(deps: DepsAplicarAtualizacao = {}): Promise<void> {
  const cachesApi = deps.caches ?? (typeof caches !== 'undefined' ? caches : undefined)
  if (cachesApi) {
    const keys = await cachesApi.keys()
    await Promise.all(keys.map((k) => cachesApi.delete(k)))
  }
  const getReg = deps.getRegistration ?? (() => (
    typeof navigator !== 'undefined' && navigator.serviceWorker
      ? navigator.serviceWorker.getRegistration()
      : Promise.resolve(undefined)
  ))
  const reg = await getReg()
  if (reg?.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' })
  const recarregar = deps.recarregar ?? (() => { location.reload() })
  recarregar()
}

export function iniciarDetector(
  onMudanca: (estado: EstadoAtualizacao) => void,
  deps: DepsDetector = {},
): () => void {
  let encerrado = false
  let publicada: InfoVersao | null = null
  let swAguardando = false

  const emitir = () => { if (!encerrado) onMudanca({ publicada, swAguardando }) }

  const checar = async () => {
    publicada = await (deps.buscar ?? buscarVersaoPublicada)()
    swAguardando = await (deps.checarSW ?? checarServiceWorkerAguardando)()
    emitir()
  }

  void checar()
  const id = setInterval(() => { void checar() }, deps.intervaloMs ?? INTERVALO_CHECAGEM_MS)
  const noFoco = () => { void checar() }
  const naVisibilidade = () => {
    const doc = deps.doc ?? (typeof document !== 'undefined' ? document : undefined)
    if (!doc || doc.visibilityState === 'visible') void checar()
  }

  const doc = deps.doc ?? (typeof document !== 'undefined' ? document : undefined)
  const win = deps.win ?? (typeof window !== 'undefined' ? window : undefined)
  doc?.addEventListener('visibilitychange', naVisibilidade)
  win?.addEventListener('focus', noFoco)

  return () => {
    encerrado = true
    clearInterval(id)
    doc?.removeEventListener('visibilitychange', naVisibilidade)
    win?.removeEventListener('focus', noFoco)
  }
}

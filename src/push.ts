import { supabase } from './supabase'
const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined
// Mude este valor para forçar UMA renovação da inscrição em todos os aparelhos.
const VERSAO_INSCRICAO = '2'
const CHAVE_VERSAO = 'planner.pushInscricaoV'

const b64 = (s: string) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))) }

export const pushSuportado = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/**
 * Garante uma inscrição push VÁLIDA neste aparelho.
 * Antes: getSubscription() devolvia a inscrição antiga mesmo quando o FCM já a tinha
 * recusado (404/410) e a Edge Function apagado a linha; o app regravava o endpoint morto
 * a cada abertura e o próximo push falhava de novo.
 * Agora: se a linha deste endpoint sumiu do banco (o servidor a recusou), se a versão
 * mudou, ou se pedirem `renovar`, cancela a inscrição e cria outra do zero
 * (unsubscribe + subscribe gera endpoint novo no Chrome/FCM).
 */
export async function ativarPush(opts: { renovar?: boolean } = {}): Promise<string> {
  if (!pushSuportado()) return 'Este navegador não suporta notificações. No iPhone, adicione o app à Tela de Início primeiro (iOS 16.4+).'
  if (!VAPID) return 'Chave VAPID não configurada (VITE_VAPID_PUBLIC_KEY).'
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') return 'Permissão de notificação negada.'
  const reg = await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  let renovar = !!opts.renovar || localStorage.getItem(CHAVE_VERSAO) !== VERSAO_INSCRICAO
  if (sub && !renovar) {
    const { data, error } = await supabase.from('push_inscricoes').select('id').eq('endpoint', sub.endpoint).maybeSingle()
    if (!error && !data) renovar = true // servidor apagou: o FCM recusou este endpoint
  }
  if (sub && renovar) {
    const antigo = sub.endpoint
    try { await sub.unsubscribe() } catch { /* segue e cria outra */ }
    await supabase.from('push_inscricoes').delete().eq('endpoint', antigo)
    sub = null
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID) })
  const j = sub.toJSON()
  const { error } = await supabase.from('push_inscricoes').upsert({ endpoint: j.endpoint, p256dh: j.keys!.p256dh, auth: j.keys!.auth }, { onConflict: 'endpoint' })
  if (error) return 'Erro ao salvar: ' + error.message
  localStorage.setItem(CHAVE_VERSAO, VERSAO_INSCRICAO)
  return 'Notificações ativadas neste aparelho ✅'
}

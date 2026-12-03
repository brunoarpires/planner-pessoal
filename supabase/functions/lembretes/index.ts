// Edge Function (Deno) chamada a cada 1 min pelo pg_cron (ver supabase/cron.sql).
// Envia lembretes antes das atividades e no horário de fim do dia, por Web Push.
// Secrets: CRON_SECRET, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:...), APP_URL
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3'

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
// Config: variável de ambiente (secrets) ou tabela config_privada (mesma chave)
let CFG: Record<string, string> = {}
const env = (k: string) => Deno.env.get(k) ?? CFG[k] ?? ''
let APP = '/'

function agora(fuso: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date()).map((x) => [x.type, x.value]))
  return { data: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) }
}
const min = (h: string) => { const [a, b] = h.split(':').map(Number); return a * 60 + b }

/** Reserva atômica a chave (insert). true = nós ficamos com o envio; false = já estava marcada. */
async function reivindicar(chave: string) {
  const { error } = await db.from('lembretes_enviados').insert({ chave })
  return !error
}
/** Libera a reserva para tentar de novo no próximo ciclo (ex.: push falhou / sem inscrição). */
async function liberar(chave: string) {
  await db.from('lembretes_enviados').delete().eq('chave', chave)
}

type Res = { ok: number; falhas: number; inscricoes: number }
const stats = { ok: 0, falhas: 0, semInscricao: 0 }

async function push(userId: string, title: string, body: string, tag: string, ttlSeconds: number): Promise<Res> {
  if (!env('VAPID_PRIVATE_KEY')) { console.error('VAPID_PRIVATE_KEY ausente'); return { ok: 0, falhas: 0, inscricoes: 0 } }
  const { data } = await db.from('push_inscricoes').select('*').eq('user_id', userId)
  const subs = data ?? []
  if (!subs.length) { stats.semInscricao++; console.warn(`push sem inscrição user=${userId} tag=${tag}`) }
  let ok = 0, falhas = 0
  await Promise.all(subs.map(async (s) => {
    try {
      const r = await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title, body, tag, url: APP }), { urgency: 'high', TTL: ttlSeconds })
      ok++; console.log(`push ok user=${userId} status=${r.statusCode} sub=${s.id} tag=${tag}`)
    } catch (e) {
      falhas++
      const err = e as { statusCode?: number; body?: string; message?: string }
      console.error(`push falhou user=${userId} status=${err.statusCode ?? '-'} sub=${s.id} tag=${tag} body=${String(err.body ?? err.message ?? '').slice(0, 300)}`)
      if (err.statusCode === 404 || err.statusCode === 410) await db.from('push_inscricoes').delete().eq('id', s.id)
    }
  }))
  stats.ok += ok; stats.falhas += falhas
  return { ok, falhas, inscricoes: subs.length }
}

Deno.serve(async (req) => {
  const { data: cfgRows } = await db.from('config_privada').select('*')
  CFG = Object.fromEntries((cfgRows ?? []).map((r) => [r.chave, r.valor])); APP = env('APP_URL') || '/'
  if (req.headers.get('Authorization') !== `Bearer ${env('CRON_SECRET')}`) return new Response('não autorizado', { status: 401 })
  if (env('VAPID_PRIVATE_KEY')) webpush.setVapidDetails(env('VAPID_SUBJECT') || 'mailto:admin@example.com', env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'))

  stats.ok = 0; stats.falhas = 0; stats.semInscricao = 0
  const { data: membros } = await db.from('membros').select('*')
  // Carrega TTL (minutos) de cada família para converter em segundos
  const { data: familias } = await db.from('familias').select('id,notificacao_ttl_min')
  const ttlPorFamilia: Record<string, number> = {}
  for (const f of familias ?? []) ttlPorFamilia[f.id] = (f.notificacao_ttl_min ?? 15) * 60 // min → seg
  let enviados = 0
  // Fila de avisos (ex.: atividade compartilhada com você)
  const { data: fila } = await db.from('notificacoes').select('*').order('criado_em').limit(200)
  for (const n of fila ?? []) {
    // notificações usam TTL da família do destinatário
    const membroNotif = membros?.find((x) => x.user_id === n.user_id)
    const ttl = membroNotif ? (ttlPorFamilia[membroNotif.familia_id] ?? 900) : 900
    const r = await push(n.user_id, n.titulo, n.corpo, `notif-${n.id}`, ttl)
    if (r.ok > 0) enviados++
    await db.from('notificacoes').delete().eq('id', n.id)
  }
  for (const m of membros ?? []) {
    const { data: hoje, min: agoraMin } = agora(m.fuso)
    const { data: ativs } = await db.from('atividades').select('id,titulo,hora,status_pessoal,lembrete_canal').eq('user_id', m.user_id).eq('data', hoje)
    const ttl = ttlPorFamilia[m.familia_id] ?? 900

    // 1) Lembrete antes de cada atividade
    for (const a of ativs ?? []) {
      if (!a.hora || a.status_pessoal || a.lembrete_canal === 'nenhum' || a.lembrete_canal === 'email') continue
      const c = a.lembrete_canal ?? 'celular'
      const falta = min(a.hora) - agoraMin
      // Só celular/ambos usam push aqui; o `if` (não `continue`) deixa o laço seguir para o fim do dia.
      if (falta >= 0 && falta <= m.lembrete_min && (c === 'celular' || c === 'ambos')) {
        const chave = `ativ:${a.id}`
        if (!(await reivindicar(chave))) continue
        const txt = `${a.titulo} às ${a.hora.slice(0, 5)}`
        const r = await push(m.user_id, '⏰ Próxima atividade', txt, a.id, ttl)
        // Só mantém a marca se ao menos um aparelho aceitou; senão libera para tentar de novo
        // no próximo minuto (dentro da janela de lembrete_min), após renovar a inscrição.
        if (r.ok > 0) enviados++
        else await liberar(chave)
      }
    }
    // 2) Fim do dia com checklist incompleto (avisa 30 min antes e no horário; janela de 15 min para retry)
    const pend = (ativs ?? []).filter((a) => !a.status_pessoal).length
    const fim = min(m.fim_dia)
    for (const [antes, rot] of [[30, 'em 30 minutos'], [0, 'agora']] as const) {
      const chaveFim = `fim:${m.user_id}:${hoje}:${antes}`
      if (pend && agoraMin >= fim - antes && agoraMin <= fim - antes + 15) {
        if (!(await reivindicar(chaveFim))) continue
        const txt = `Seu dia fecha ${rot}: ${pend} atividade(s) sem checklist. Você pode marcar ou ajustar depois no app.`
        const r = await push(m.user_id, '📋 Feche seu checklist', txt, `fim-${hoje}`, ttl)
        if (r.ok > 0) enviados++
        else await liberar(chaveFim)
      }
    }
  }
  return Response.json({ ok: true, enviados, push: stats })
})

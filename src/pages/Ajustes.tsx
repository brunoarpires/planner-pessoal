import { SeletorHora } from '../components/SeletorHora'
import { useEffect, useState } from 'react'
import { api, type Familia, type Membro } from '../api'
import { supabase } from '../supabase'
import { conectarGoogle, conectarGoogleParaLimpar, desconectarGoogle, limparOrfaosGoogle, retomarSyncGoogle, sincronizarGoogle, statusGoogle, type ProgressoDesconectar, type ResultadoOrfaos, type StatusGoogle } from '../google'
import { AVISO_CONECTAR_SO_LIMPAR, AVISO_LOCALIZANDO, AVISO_REMOVENDO, AVISO_SYNC_PAUSADO, CHAVE_INICIAR_LIMPEZA_GOOGLE, ErroDesconectar, mensagemSucessoRemover, percentualRemocao, precisaReconectarGoogle, textoProgressoRemocao } from '../google-desconectar'
import { ativarPush } from '../push'
import { GerenciarCategorias } from '../categorias'
import { Convidar } from '../components/Convidar'

export function Ajustes({ eu, onMudou, orfaos, onOrfaosMudou, destaqueOrfaos }: {
  eu: Membro
  onMudou: () => void
  orfaos: ResultadoOrfaos | null
  onOrfaosMudou: () => void
  destaqueOrfaos?: boolean
}) {
  const [c, setC] = useState({ inicio_dia: eu.inicio_dia.slice(0, 5), horas_dia: String(eu.horas_dia), fim_dia: eu.fim_dia.slice(0, 5), lembrete_min: String(eu.lembrete_min), lembrete_email: eu.lembrete_email, lembrete_push: eu.lembrete_push, nome: eu.nome })
  const [toast, setToast] = useState<{ ok: boolean; txt: string } | null>(null), [salvando, setSalvando] = useState(false)
  const [msg, setMsg] = useState(''), [google, setGoogle] = useState<StatusGoogle | null>(null)
  const [familia, setFamilia] = useState<Familia | null>(null), [membros, setMembros] = useState<Membro[]>([])
  const [ttlMin, setTtlMin] = useState('')
  const admin = eu.papel === 'administrador'
  const carregarFam = () => { api.familia().then((f) => { setFamilia(f); if (f) setTtlMin(String(f.notificacao_ttl_min)) }); api.membros().then(setMembros) }
  useEffect(carregarFam, [])
  const carregarGoogle = () => { statusGoogle().then(setGoogle) }
  useEffect(carregarGoogle, [])
  useEffect(() => {
    if (destaqueOrfaos && orfaos && orfaos.encontrados > 0) {
      document.getElementById('limpeza-orfaos')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [destaqueOrfaos, orfaos])
  const quando = (d: string | null) => d ? new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'ainda não'
  const tentar = async (f: () => Promise<unknown>, ok?: string) => { setMsg(''); try { const r = await f(); setMsg(typeof r === 'string' ? r : ok || 'Salvo ✅') } catch (e) { setMsg((e as Error).message) } }
  const [limpandoOrfaos, setLimpandoOrfaos] = useState(false)
  const [resultadoOrfaos, setResultadoOrfaos] = useState<string | null>(null)
  const [faseDesconectar, setFaseDesconectar] = useState<'escolha' | 'removendo' | 'sucesso' | 'falha' | null>(null)
  const [progressoDesconectar, setProgressoDesconectar] = useState<ProgressoDesconectar | null>(null)
  const [sucessoDesconectar, setSucessoDesconectar] = useState('')
  const [pendentesDesconectar, setPendentesDesconectar] = useState<{ ids: string[]; removidos: number } | null>(null)
  const avisarPronto = (txt: string) => {
    setToast({ ok: true, txt })
    setTimeout(() => setToast(null), 6000)
    try { if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification(txt) } catch { /* */ }
  }
  const removerEDesconectar = async (retomar = false) => {
    setFaseDesconectar('removendo'); setMsg('')
    if (!retomar) { setProgressoDesconectar({ fase: 'localizando', feitos: 0, total: 0 }); setPendentesDesconectar(null) }
    try {
      const r = await desconectarGoogle({
        removerEventos: true,
        onProgresso: setProgressoDesconectar,
        idsPendentes: retomar ? pendentesDesconectar?.ids : undefined,
        jaRemovidos: retomar ? pendentesDesconectar?.removidos : undefined,
      })
      if (!r.desconectado) throw new ErroDesconectar('A conta ainda aparece conectada. Tente desconectar de novo.', { removidos: r.removidos ?? 0, total: r.encontrados ?? 0, idsPendentes: [] })
      const txt = mensagemSucessoRemover(r.removidos ?? 0)
      setSucessoDesconectar(txt)
      setFaseDesconectar('sucesso')
      setPendentesDesconectar(null)
      avisarPronto(txt)
      carregarGoogle(); onOrfaosMudou()
    } catch (e) {
      const err = e as ErroDesconectar
      const pend = err instanceof ErroDesconectar ? { ids: err.idsPendentes, removidos: err.removidos } : null
      setPendentesDesconectar(pend)
      if (err instanceof ErroDesconectar && err.total > 0) setProgressoDesconectar({ fase: 'removendo', feitos: err.removidos, total: err.total })
      setFaseDesconectar('falha')
      setMsg((e as Error).message)
      carregarGoogle()
    }
  }
  useEffect(() => {
    if (sessionStorage.getItem(CHAVE_INICIAR_LIMPEZA_GOOGLE) !== '1') return
    sessionStorage.removeItem(CHAVE_INICIAR_LIMPEZA_GOOGLE)
    void removerEDesconectar(false)
  }, [])
  const fmtOrfao = (d: string | null, h: string | null) => {
    if (!d) return ''
    const data = d.split('-').reverse().join('/')
    return h ? `${data} às ${h.slice(0, 5)}` : data
  }
  return (
    <div className="space-y-4">
      <div className="card space-y-3"><h2 className="font-semibold">Meu dia</h2>
        <div><label className="lbl">Meu nome</label><input className="inp" value={c.nome} onChange={(e) => setC({ ...c, nome: e.target.value })} /></div>
        <div className="space-y-3">
          <div><label className="lbl">Início do dia</label><SeletorHora valor={c.inicio_dia} onChange={(v) => setC({ ...c, inicio_dia: v })} /></div>
          <div><label className="lbl">Horas no dia</label><input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={2} className="inp" value={c.horas_dia} onChange={(e) => setC({ ...c, horas_dia: e.target.value.replace(/\D/g, '') })} /></div>
        </div>
        <div><label className="lbl">Fim do dia (obrigatório) — fechar checklist até</label><SeletorHora valor={c.fim_dia} onChange={(v) => setC({ ...c, fim_dia: v || '22:00' })} /></div>
        <div><label className="lbl">Lembrar antes da atividade (min)</label><input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={3} className="inp" value={c.lembrete_min} onChange={(e) => setC({ ...c, lembrete_min: e.target.value.replace(/\D/g, '') })} /></div>
        <button className="btn w-full" disabled={salvando} onClick={async () => {
          const h = Number(c.horas_dia), l = Number(c.lembrete_min)
          if (!c.horas_dia || h < 1 || h > 24) return setToast({ ok: false, txt: 'Horas no dia deve ser entre 1 e 24.' })
          if (c.lembrete_min === '' || l < 0 || l > 240) return setToast({ ok: false, txt: 'Lembrete deve ser entre 0 e 240 min.' })
          setSalvando(true); setToast(null)
          try {
            const s = await api.salvarConfig(eu.user_id, { ...c, horas_dia: h, lembrete_min: l })
            setC({ ...c, horas_dia: String(s.horas_dia), lembrete_min: String(s.lembrete_min) })
            setToast({ ok: true, txt: `Salvo ✅ (${s.horas_dia}h no dia)` }); onMudou()
          } catch (e) { setToast({ ok: false, txt: (e as Error).message }) } finally { setSalvando(false); setTimeout(() => setToast(null), 4000) }
        }}>{salvando ? 'Salvando…' : 'Salvar'}</button>
        {toast && <div role="status" className={`fixed left-4 right-4 bottom-24 z-50 rounded-xl px-4 py-3 text-sm text-white shadow-lg text-center ${toast.ok ? 'bg-emerald-600' : 'bg-red-600'}`}>{toast.txt}</div>}
      </div>
      {admin && familia && (
        <div className="card space-y-3">
          <h2 className="font-semibold">Configurações da Família</h2>
          <div>
            <label className="lbl">Se o celular estiver sem internet, por quanto tempo esperar a notificação (minutos)</label>
            <p className="text-xs text-slate-500 mb-2">Quando o lembrete é enviado e o celular está sem internet, a notificação fica esperando por esse tempo. Se a internet voltar antes, ela aparece. Se esse tempo acabar antes, ela não aparece mais. Isso é diferente de "Lembrar antes da atividade", que define a antecedência do envio.</p>
            <input 
              type="text" 
              inputMode="numeric" 
              pattern="[0-9]*" 
              maxLength={5} 
              className="inp" 
              value={ttlMin} 
              onChange={(e) => setTtlMin(e.target.value.replace(/\D/g, ''))} 
            />
          </div>
          <button className="btn w-full" disabled={salvando} onClick={async () => {
            const t = Number(ttlMin)
            if (!ttlMin || t < 1 || t > 40320) return setToast({ ok: false, txt: 'O tempo de espera deve estar entre 1 e 40320 minutos (28 dias).' })
            setSalvando(true); setToast(null)
            try {
              const f = await api.salvarConfigFamilia(familia.id, { notificacao_ttl_min: t })
              setTtlMin(String(f.notificacao_ttl_min))
              setToast({ ok: true, txt: `Salvo ✅ (espera ${f.notificacao_ttl_min} min)` })
            } catch (e) { setToast({ ok: false, txt: (e as Error).message }) } 
            finally { setSalvando(false); setTimeout(() => setToast(null), 4000) }
          }}>{salvando ? 'Salvando…' : 'Salvar configuração da família'}</button>
        </div>
      )}
      <div className="card space-y-2"><h2 className="font-semibold">Integrações</h2>
        <button className="btn-sec w-full" onClick={() => tentar(() => ativarPush({ renovar: true }))}>🔔 Ativar notificações neste aparelho</button>
        <div className="rounded-xl border border-slate-200 p-3 space-y-2">
          <div className="font-medium">📅 Google Agenda</div>
          {faseDesconectar === 'removendo' ? (
            <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-2">
              <p className="text-sm font-medium text-amber-900">{progressoDesconectar?.fase === 'localizando' || !progressoDesconectar?.total ? AVISO_LOCALIZANDO : AVISO_REMOVENDO}</p>
              {progressoDesconectar?.fase === 'localizando' && (progressoDesconectar.janelas ?? 0) > 0 && (
                <p className="text-xs text-slate-600">Procurando na agenda… janela {progressoDesconectar.janela} de {progressoDesconectar.janelas}</p>
              )}
              {(progressoDesconectar?.total ?? 0) > 0 && (
                <>
                  <p className="text-sm font-medium text-amber-950 tabular-nums">{textoProgressoRemocao(progressoDesconectar!.feitos, progressoDesconectar!.total)}</p>
                  <div className="h-2.5 rounded-full bg-amber-200 overflow-hidden" aria-hidden>
                    <div className="h-full bg-amber-600 transition-all duration-300" style={{ width: `${percentualRemocao(progressoDesconectar!.feitos, progressoDesconectar!.total)}%` }} />
                  </div>
                </>
              )}
              <p className="text-xs text-slate-600">A conta só será desconectada quando isso terminar.</p>
            </div>
          ) : faseDesconectar === 'sucesso' ? (
            <>
              <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 space-y-1">
                <p className="text-sm font-medium text-emerald-800">{sucessoDesconectar || 'Pronto! Eventos removidos e conta desconectada'}</p>
              </div>
              <p className="text-sm text-slate-500">Não conectado. Conecte uma vez e pronto: suas atividades vão para a agenda e os eventos aparecem no app.</p>
              <button className="btn w-full" onClick={() => { setFaseDesconectar(null); tentar(conectarGoogle) }}>Conectar Google Agenda</button>
              <button type="button" className="btn-sec w-full text-sm" onClick={() => { setFaseDesconectar(null); tentar(conectarGoogleParaLimpar) }}>{AVISO_CONECTAR_SO_LIMPAR}</button>
            </>
          ) : !google ? <p className="text-sm text-slate-500">Verificando…</p>
            : google.conectado ? <>
              <p className={`text-sm ${google.erro ? 'text-red-600' : 'text-emerald-700'}`}>{google.erro ? ( /rate limit|rateLimitExceeded|usageLimits/i.test(google.erro) ? '⚠️ A Google Agenda pediu para esperar (muitas requisições). Você pode tentar de novo em instantes, sem precisar reconectar.' : `⚠️ ${google.erro}`) : google.desconectando ? '⏸️ Conectado — sincronização pausada durante a remoção dos eventos.' : '✅ Conectado — sincroniza sozinho periodicamente e ao editar.'}</p>
              <p className="text-xs text-slate-500">Última sincronização: {quando(google.ultimo_sync)}</p>
              {google.desconectando && <p className="text-xs text-amber-800">{AVISO_SYNC_PAUSADO}</p>}
              <div className="flex gap-2">
                <button className="btn-sec flex-1 text-sm" onClick={() => tentar(async () => { await sincronizarGoogle(); carregarGoogle(); onOrfaosMudou() }, 'Sincronizado ✅')}>Sincronizar agora</button>
                {precisaReconectarGoogle(google.erro) && <button className="btn flex-1 text-sm" onClick={() => tentar(conectarGoogle)}>Reconectar</button>}
                <button className="btn-sec text-sm text-red-600" onClick={() => { setMsg(''); setFaseDesconectar('escolha') }}>Desconectar</button>
              </div>
              {faseDesconectar === 'escolha' && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 space-y-2">
                  <p className="text-sm font-medium text-red-800">Desconectar o Google Agenda?</p>
                  <p className="text-xs text-slate-600">Se você escolher remover, o Planner <strong>primeiro</strong> apaga da sua Agenda os eventos que ele criou (e os lembretes deles). Os outros compromissos não são alterados. Você vê o progresso (por exemplo 12 de 40 eventos, 30%) e <strong>só depois</strong> de terminar isso a conta é desconectada. Você também pode só desconectar e deixar os eventos na agenda.</p>
                  <div className="flex flex-col gap-2">
                    <button type="button" className="btn w-full text-sm !bg-red-600" onClick={() => removerEDesconectar(false)}>Remover os eventos do Planner e depois desconectar</button>
                    <button type="button" className="btn-sec w-full text-sm" onClick={async () => {
                      setMsg('')
                      try {
                        await desconectarGoogle({ removerEventos: false })
                        setFaseDesconectar(null)
                        carregarGoogle(); onOrfaosMudou()
                      } catch (e) { setMsg((e as Error).message) }
                    }}>Manter os eventos e desconectar</button>
                    <button type="button" className="btn-sec w-full text-sm" onClick={() => setFaseDesconectar(null)}>Cancelar</button>
                  </div>
                </div>
              )}
              {faseDesconectar === 'falha' && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 space-y-2">
                  {(progressoDesconectar?.total ?? 0) > 0 && (
                    <>
                      <p className="text-sm font-medium text-red-800 tabular-nums">{textoProgressoRemocao(progressoDesconectar!.feitos, progressoDesconectar!.total)}</p>
                      <div className="h-2.5 rounded-full bg-red-200 overflow-hidden" aria-hidden>
                        <div className="h-full bg-red-500" style={{ width: `${percentualRemocao(progressoDesconectar!.feitos, progressoDesconectar!.total)}%` }} />
                      </div>
                    </>
                  )}
                  <p className="text-xs text-slate-700">{msg || 'A remoção foi interrompida. A conta continua conectada.'}</p>
                  <div className="flex flex-col gap-2">
                    <button type="button" className="btn w-full text-sm" onClick={() => removerEDesconectar(!!pendentesDesconectar?.ids.length)}>Tentar de novo</button>
                    <button type="button" className="btn-sec w-full text-sm" onClick={() => { setFaseDesconectar(null); setMsg('') }}>Fechar (sincronização continua pausada)</button>
                    <button type="button" className="btn-sec w-full text-sm" onClick={() => tentar(async () => { await retomarSyncGoogle(); setFaseDesconectar(null); setMsg(''); carregarGoogle() }, 'Sincronização retomada. A conta continua conectada.')}>Voltar a sincronizar, sem desconectar</button>
                  </div>
                </div>
              )}
              {orfaos && orfaos.encontrados > 0 && (
                <div id="limpeza-orfaos" className={`rounded-lg border p-3 space-y-2 ${destaqueOrfaos ? 'border-brand-400 bg-brand-50' : 'border-slate-200 bg-slate-50'}`}>
                  <p className="text-sm font-medium">Eventos órfãos na Agenda</p>
                  <p className="text-xs text-slate-600">Encontramos {orfaos.encontrados} evento{orfaos.encontrados === 1 ? '' : 's'} que o Planner criou e cuja atividade já não existe (ou é duplicata). Seus outros compromissos não entram nesta lista.</p>
                  <ul className="max-h-40 overflow-auto text-sm space-y-1">
                    {orfaos.orfaos.map((o) => (
                      <li key={o.id}>
                        <span className="font-medium">{o.titulo}</span>
                        {o.data && <span className="text-slate-500"> — {fmtOrfao(o.data, o.hora)}</span>}
                        <span className="text-xs text-slate-400"> · {o.motivo === 'duplicata_com_canonico' ? 'duplicata' : 'atividade apagada'}</span>
                      </li>
                    ))}
                  </ul>
                  <button className="btn w-full text-sm" disabled={limpandoOrfaos} onClick={async () => {
                    if (!confirm(`Remover ${orfaos.encontrados} evento(s) órfão(s) da sua Google Agenda? Isso não apaga outros compromissos.`)) return
                    setLimpandoOrfaos(true); setResultadoOrfaos(null)
                    try {
                      const r = await limparOrfaosGoogle()
                      const txt = r.erros ? `${r.orfaos_removidos} removido(s), ${r.erros} erro(s).` : `${r.orfaos_removidos} removido(s).`
                      setResultadoOrfaos(txt); setMsg(txt); onOrfaosMudou(); carregarGoogle()
                    } catch (e) { setMsg((e as Error).message) }
                    finally { setLimpandoOrfaos(false) }
                  }}>{limpandoOrfaos ? 'Removendo…' : `Remover ${orfaos.encontrados} evento${orfaos.encontrados === 1 ? '' : 's'}`}</button>
                  {resultadoOrfaos && <p className="text-xs text-emerald-700">{resultadoOrfaos}</p>}
                </div>
              )}
              </>
            : <>
              <p className="text-sm text-slate-500">Não conectado. Conecte uma vez e pronto: suas atividades vão para a agenda e os eventos aparecem no app.</p>
              <button className="btn w-full" onClick={() => { setFaseDesconectar(null); tentar(conectarGoogle) }}>Conectar Google Agenda</button>
              <button type="button" className="btn-sec w-full text-sm" onClick={() => { setFaseDesconectar(null); tentar(conectarGoogleParaLimpar) }}>{AVISO_CONECTAR_SO_LIMPAR}</button>
              <p className="text-xs text-slate-500">Essa opção não volta a enviar suas atividades. Só apaga da Agenda os eventos que o Planner criou e desconecta de novo.</p></>}
        </div>
      </div>
      {msg && <p className="text-sm text-center">{msg}</p>}
      <div className="card space-y-2"><h2 className="font-semibold">Família {familia?.nome}</h2>
        {admin && familia && <Convidar familia={familia.nome} codigo={familia.codigo_convite} />}
        {admin && familia && <div className="text-sm">Código de convite: <b className="tracking-widest">{familia.codigo_convite}</b> <button className="text-brand-600 ml-2" onClick={() => tentar(async () => { await api.novoCodigo(); carregarFam() }, 'Novo código gerado')}>gerar novo</button></div>}
        {membros.map((m) => (
          <div key={m.user_id} className="flex items-center gap-2 py-1 text-sm">
            <span className="flex-1 min-w-0 truncate">{m.nome} {m.papel === 'administrador' && <span className="text-xs bg-brand-100 text-brand-700 rounded px-1">admin</span>}<br /><span className="text-xs text-slate-500">fim do dia {m.fim_dia.slice(0, 5)}</span></span>
            {admin && m.user_id !== eu.user_id && <>
              <button className="text-xs text-brand-600" onClick={() => tentar(async () => { await api.definirPapel(m.user_id, m.papel === 'administrador' ? 'membro' : 'administrador'); carregarFam() })}>{m.papel === 'administrador' ? 'tirar admin' : 'tornar admin'}</button>
              <button className="text-xs text-red-600" onClick={() => confirm(`Remover ${m.nome}?`) && tentar(async () => { await api.remover(m.user_id); carregarFam() })}>remover</button></>}
          </div>))}
      </div>
      <GerenciarCategorias familiaId={eu.familia_id} admin={admin} />
      <button className="btn-sec w-full" onClick={() => supabase.auth.signOut()}>Sair da conta</button>
    </div>
  )
}

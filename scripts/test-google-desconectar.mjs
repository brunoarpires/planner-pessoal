import assert from 'node:assert/strict'
import {
  idsEventosDoPlannerParaRemover, idEventoParaExcluir, janelasDeVarredura, particionarEmLotes,
  percentualRemocao, textoProgressoRemocao, mensagemFalhaAcessoAgenda, mensagemRemocaoParcial,
  mensagemErroInterrompido, mensagemErroDesconectar, mensagemSucessoRemover, precisaReconectarGoogle,
  ehErroHttpOuTimeout, mensagemContaAindaConectada, deveSincronizarAposGuardarToken,
  AVISO_REMOVENDO, AVISO_SUCESSO_REMOVER, AVISO_LOCALIZANDO, AVISO_SYNC_PAUSADO, AVISO_CONECTAR_SO_LIMPAR,
  TAMANHO_LOTE_DESCONECTAR,
} from '../node_modules/.tmp/teste/google-desconectar.js'

let n = 0; const t = (nome, fn) => { fn(); n++; console.log('✔', nome) }

t('só ids guardados pelo Planner entram na remoção', () => {
  const ids = idsEventosDoPlannerParaRemover({
    idsNasAtividades: ['g-atv', null, '', 'g-atv'],
    idsNasExclusoes: ['g-exc'],
    eventosNaAgenda: [
      { id: 'g-marca', status: 'confirmed', extendedProperties: { private: { plannerId: 'a1' } } },
      { id: 'pessoal', status: 'confirmed', extendedProperties: { private: {} } },
      { id: 'consulta', status: 'confirmed' },
      { id: 'g-cancelado', status: 'cancelled', extendedProperties: { private: { plannerId: 'a2' } } },
      { status: 'confirmed', extendedProperties: { private: { plannerId: 'a3' } } },
    ],
  })
  assert.deepEqual(ids.sort(), ['g-atv', 'g-exc', 'g-marca'])
})

t('lista vazia não remove nada', () => {
  assert.deepEqual(idsEventosDoPlannerParaRemover({}), [])
  assert.deepEqual(idsEventosDoPlannerParaRemover({ idsNasAtividades: [null], eventosNaAgenda: [] }), [])
})

t('união não apaga evento pessoal mesmo com lista grande', () => {
  const ids = idsEventosDoPlannerParaRemover({
    idsNasAtividades: [],
    idsNasExclusoes: [],
    eventosNaAgenda: [
      { id: 'dentista', status: 'confirmed', summary: 'Dentista' },
      { id: 'g1', status: 'confirmed', extendedProperties: { private: { plannerId: 'atv-1' } } },
    ],
  })
  assert.deepEqual(ids, ['g1'])
  assert.ok(!ids.includes('dentista'))
})

t('instâncias da mesma série entram só pelo id mestre', () => {
  assert.equal(idEventoParaExcluir({ id: 'abc_20260101T120000Z', recurringEventId: 'abc' }), 'abc')
  assert.equal(idEventoParaExcluir({ id: 'unico' }), 'unico')
  const ids = idsEventosDoPlannerParaRemover({
    eventosNaAgenda: [
      { id: 'ser_20260101T100000Z', recurringEventId: 'ser', status: 'confirmed', extendedProperties: { private: { plannerId: 'r1' } } },
      { id: 'ser_20260102T100000Z', recurringEventId: 'ser', status: 'confirmed', extendedProperties: { private: { plannerId: 'r1' } } },
      { id: 'avulso', status: 'confirmed', extendedProperties: { private: { plannerId: 'a1' } } },
    ],
  })
  assert.deepEqual(ids.sort(), ['avulso', 'ser'])
})

t('particiona em lotes e calcula porcentagem', () => {
  assert.deepEqual(particionarEmLotes([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]])
  assert.deepEqual(particionarEmLotes([], 20), [])
  assert.equal(TAMANHO_LOTE_DESCONECTAR, 20)
  assert.equal(percentualRemocao(0, 0), 100)
  assert.equal(percentualRemocao(0, 10), 0)
  assert.equal(percentualRemocao(3, 10), 30)
  assert.equal(percentualRemocao(10, 10), 100)
  assert.equal(textoProgressoRemocao(0, 0), 'Nenhum evento do Planner para remover')
  assert.equal(textoProgressoRemocao(12, 40), '12 de 40 eventos (30%)')
  assert.equal(textoProgressoRemocao(1, 1), '1 de 1 evento (100%)')
})

t('janelas de varredura cobrem o intervalo sem buraco', () => {
  const j = janelasDeVarredura('2026-11-30', 800, 800, 200)
  assert.ok(j.length >= 8)
  assert.equal(j[0].inicio, '2024-09-21')
  assert.equal(j[j.length - 1].termino, '2029-02-07')
  for (let i = 1; i < j.length; i++) assert.equal(j[i].inicio, j[i - 1].termino)
})

t('mensagens de erro avisam que eventos podem permanecer', () => {
  const m = mensagemFalhaAcessoAgenda('Acesso ao Google expirou ou foi removido. Conecte de novo.')
  assert.match(m, /podem ter ficado/)
  assert.match(m, /Reconecte/)
  const p = mensagemRemocaoParcial(3, 2, 10)
  assert.match(p, /3/)
  assert.match(p, /10/)
  assert.match(p, /2 falharam/)
  assert.match(p, /continua conectada/)
})

t('erro de timeout/non-2xx vira aviso amigável com quantos já saíram', () => {
  assert.ok(ehErroHttpOuTimeout('Edge Function returned a non-2xx status code'))
  const m = mensagemErroDesconectar('Edge Function returned a non-2xx status code', { removidos: 40, total: 1220 })
  assert.match(m, /foi interrompida/)
  assert.match(m, /40 de 1220/)
  assert.match(m, /continua conectada/)
  assert.doesNotMatch(m, /non-2xx/)
  const zero = mensagemErroDesconectar('Failed to send a request to the Edge Function')
  assert.match(zero, /Não foi possível confirmar quantos/)
  const rate = mensagemErroDesconectar('Google Agenda 403: Rate Limit Exceeded', { removidos: 20, total: 100 })
  assert.match(rate, /esperar/)
  assert.match(rate, /20 de 100/)
})

t('sucesso e reconexão só quando o acesso expirou', () => {
  assert.equal(mensagemSucessoRemover(0), 'Pronto! Nenhum evento do Planner para remover. Conta desconectada')
  assert.equal(mensagemSucessoRemover(1), 'Pronto! 1 evento removido e conta desconectada')
  assert.equal(mensagemSucessoRemover(12), 'Pronto! 12 eventos removidos e conta desconectada')
  assert.equal(precisaReconectarGoogle(null), false)
  assert.equal(precisaReconectarGoogle('Rate Limit Exceeded'), false)
  assert.ok(precisaReconectarGoogle('Acesso ao Google expirou ou foi removido. Conecte de novo.'))
})

t('avisos do fluxo: primeiro remove, depois desconecta', () => {
  assert.equal(AVISO_LOCALIZANDO, 'Localizando eventos do Planner na sua agenda…')
  assert.equal(AVISO_REMOVENDO, 'Removendo eventos do Planner da sua agenda…')
  assert.equal(AVISO_SUCESSO_REMOVER, 'Eventos removidos e conta desconectada')
  const inter = mensagemErroInterrompido({ removidos: 0, total: 50 })
  assert.match(inter, /50 evento/)
})

t('não sincroniza depois de recusar ou de conectar só para limpar', () => {
  assert.equal(deveSincronizarAposGuardarToken('ok'), true)
  assert.equal(deveSincronizarAposGuardarToken('recusado'), false)
  assert.equal(deveSincronizarAposGuardarToken('limpar'), false)
  assert.equal(deveSincronizarAposGuardarToken('sem_token'), false)
  assert.match(mensagemContaAindaConectada(40, 857), /ainda aparece conectada/)
  assert.match(mensagemContaAindaConectada(40, 857), /40 de 857/)
  assert.match(mensagemContaAindaConectada(), /ainda aparece conectada/)
  assert.match(AVISO_SYNC_PAUSADO, /pausada/)
  assert.match(AVISO_CONECTAR_SO_LIMPAR, /só para removê-los/)
})

console.log(n, 'testes google-desconectar ok')

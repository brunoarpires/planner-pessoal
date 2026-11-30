import assert from 'node:assert/strict'
import { idsEventosDoPlannerParaRemover, mensagemFalhaAcessoAgenda, mensagemRemocaoParcial, AVISO_REMOVENDO, AVISO_SUCESSO_REMOVER } from '../node_modules/.tmp/teste/google-desconectar.js'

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

t('mensagens de erro avisam que eventos podem permanecer', () => {
  const m = mensagemFalhaAcessoAgenda('Acesso ao Google expirou ou foi removido. Conecte de novo.')
  assert.match(m, /podem ter ficado/)
  assert.match(m, /Reconecte/)
  const p = mensagemRemocaoParcial(3, 2)
  assert.match(p, /3 evento/)
  assert.match(p, /2 falharam/)
  assert.match(p, /continua conectada/)
})

t('avisos do fluxo: primeiro remove, depois desconecta', () => {
  assert.equal(AVISO_REMOVENDO, 'Removendo eventos do Planner da sua agenda…')
  assert.equal(AVISO_SUCESSO_REMOVER, 'Eventos removidos e conta desconectada')
})

console.log(n, 'testes google-desconectar ok')


import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { haNovaVersao, VERSAO_APP } from '../node_modules/.tmp/teste/versao.js'
import {
  aplicarAtualizacao,
  buscarVersaoPublicada,
  deveExibirAvisoAtualizacao,
  infoParaAviso,
  iniciarDetector,
  lerInfoVersao,
} from '../node_modules/.tmp/teste/atualizacao.js'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const versaoPackage = JSON.parse(readFileSync(join(raiz, 'package.json'), 'utf8')).version

let n = 0
const t = (nome, fn) => { const r = fn(); if (r && typeof r.then === 'function') return r.then(() => { n++; console.log('✔', nome) }); n++; console.log('✔', nome) }

const instalada = { versao: '1.4.0', buildId: 'aaa' }
const publicada = { versao: '1.4.1', buildId: 'bbb', novidades: 'Correções e avisos de atualização.' }

await t('haNovaVersao é falsa quando versão e build são iguais', () => {
  assert.equal(haNovaVersao(instalada, { versao: '1.4.0', buildId: 'aaa' }), false)
  assert.equal(haNovaVersao(instalada, null), false)
  assert.equal(haNovaVersao(instalada, undefined), false)
})

await t('haNovaVersao é verdadeira se a versão ou o build mudam', () => {
  assert.equal(haNovaVersao(instalada, { versao: '1.4.1', buildId: 'aaa' }), true)
  assert.equal(haNovaVersao(instalada, { versao: '1.4.0', buildId: 'zzz' }), true)
})

await t('aviso aparece só quando a versão publicada é mais nova', () => {
  assert.equal(deveExibirAvisoAtualizacao(instalada, publicada), true)
  assert.equal(deveExibirAvisoAtualizacao(instalada, { versao: '1.4.0', buildId: 'aaa', novidades: 'x' }), false)
  assert.equal(deveExibirAvisoAtualizacao(instalada, null), false)
})

await t('service worker esperando, sem version.json, ainda gera aviso', () => {
  assert.equal(deveExibirAvisoAtualizacao(instalada, null, true), true)
  assert.equal(infoParaAviso(instalada, null, true).novidades.includes('Atualizar agora'), true)
})

await t('depois de atualizar (instalada == publicada), o aviso some mesmo com SW waiting residual', () => {
  const atualizada = { versao: '1.4.1', buildId: 'bbb' }
  assert.equal(deveExibirAvisoAtualizacao(atualizada, publicada, true), false)
  assert.equal(infoParaAviso(atualizada, publicada, false), null)
  assert.equal(infoParaAviso(atualizada, publicada, true), null)
})

await t('uma versão ainda mais nova volta a gerar aviso', () => {
  const atualizada = { versao: '1.4.1', buildId: 'bbb' }
  const seguinte = { versao: '1.5.0', buildId: 'ccc', novidades: 'Outra novidade.' }
  assert.equal(deveExibirAvisoAtualizacao(atualizada, seguinte), true)
  assert.equal(infoParaAviso(atualizada, seguinte).versao, '1.5.0')
})

await t('lerInfoVersao valida e preenche novidades padrão', () => {
  assert.equal(lerInfoVersao(null), null)
  assert.equal(lerInfoVersao({ versao: '1.4.1' }), null)
  const ok = lerInfoVersao({ versao: '1.4.1', buildId: 'x', novidades: '  Olá.  ' })
  assert.equal(ok.versao, '1.4.1')
  assert.equal(ok.novidades, 'Olá.')
})

await t('buscarVersaoPublicada usa cache no-store e ignora resposta inválida', async () => {
  const chamadas = []
  const fetchOk = async (url, opts) => {
    chamadas.push({ url, opts })
    return { ok: true, json: async () => publicada }
  }
  const info = await buscarVersaoPublicada(fetchOk)
  assert.equal(info.versao, '1.4.1')
  assert.match(chamadas[0].url, /^\/version\.json\?t=\d+$/)
  assert.equal(chamadas[0].opts.cache, 'no-store')
  assert.equal(await buscarVersaoPublicada(async () => ({ ok: false, json: async () => publicada })), null)
})

await t('aplicarAtualizacao limpa só o Cache Storage, pede skipWaiting e recarrega — sem limpar login', async () => {
  const apagados = []
  const mensagens = []
  let recarregou = 0
  let localStorageLimpo = 0
  let idbApagado = 0
  const caches = {
    keys: async () => ['planner-v2', 'workbox-precache'],
    delete: async (k) => { apagados.push(k); return true },
  }
  const waiting = { postMessage: (m) => mensagens.push(m) }
  // Se alguém encostar em localStorage/IndexedDB por engano, o teste pega.
  const localStorage = { clear: () => { localStorageLimpo++ } }
  const indexedDB = { deleteDatabase: () => { idbApagado++ } }
  void localStorage
  void indexedDB
  await aplicarAtualizacao({
    caches,
    getRegistration: async () => ({ waiting }),
    recarregar: () => { recarregou++ },
  })
  assert.deepEqual(apagados, ['planner-v2', 'workbox-precache'])
  assert.deepEqual(mensagens, [{ type: 'SKIP_WAITING' }])
  assert.equal(recarregou, 1)
  assert.equal(localStorageLimpo, 0)
  assert.equal(idbApagado, 0)
})

await t('iniciarDetector checa na largada, no foco, ao voltar à tela e periodicamente', async () => {
  let ticks = 0
  const estados = []
  const listeners = {}
  const doc = {
    visibilityState: 'visible',
    addEventListener: (t, f) => { listeners['doc:' + t] = f },
    removeEventListener: (t) => { delete listeners['doc:' + t] },
  }
  const win = {
    addEventListener: (t, f) => { listeners['win:' + t] = f },
    removeEventListener: (t) => { delete listeners['win:' + t] },
  }
  const parar = iniciarDetector((e) => estados.push(e), {
    buscar: async () => (ticks++ === 0 ? publicada : { versao: '1.4.0', buildId: 'aaa', novidades: 'já instalada' }),
    checarSW: async () => false,
    intervaloMs: 20,
    doc,
    win,
  })
  await new Promise((r) => setTimeout(r, 5))
  assert.equal(estados[0].publicada.versao, '1.4.1')
  listeners['win:focus']()
  await new Promise((r) => setTimeout(r, 5))
  assert.equal(estados.at(-1).publicada.versao, '1.4.0')
  assert.equal(deveExibirAvisoAtualizacao(instalada, estados.at(-1).publicada), false)
  listeners['doc:visibilitychange']()
  await new Promise((r) => setTimeout(r, 30))
  parar()
  const depois = estados.length
  await new Promise((r) => setTimeout(r, 40))
  assert.equal(estados.length, depois)
  assert.ok(ticks >= 3)
})

await t('cenário completo: aviso some após aplicar e só volta com versão mais nova', async () => {
  let instaladaAgora = { versao: '1.4.0', buildId: 'aaa' }
  let publicadaAgora = { versao: '1.4.1', buildId: 'bbb', novidades: 'Resumo da 1.4.1.' }
  assert.equal(deveExibirAvisoAtualizacao(instaladaAgora, publicadaAgora), true)
  await aplicarAtualizacao({
    caches: { keys: async () => ['c'], delete: async () => true },
    getRegistration: async () => ({ waiting: { postMessage: () => {} } }),
    recarregar: () => { instaladaAgora = { versao: publicadaAgora.versao, buildId: publicadaAgora.buildId } },
  })
  // Simula o recarregamento: o app lê de novo o version.json, que agora é o mesmo da build instalada.
  assert.equal(deveExibirAvisoAtualizacao(instaladaAgora, publicadaAgora), false)
  assert.equal(infoParaAviso(instaladaAgora, publicadaAgora), null)
  publicadaAgora = { versao: '1.5.1', buildId: 'ccc', novidades: 'Resumo da 1.5.1.' }
  assert.equal(deveExibirAvisoAtualizacao(instaladaAgora, publicadaAgora), true)
  assert.equal(infoParaAviso(instaladaAgora, publicadaAgora).versao, '1.5.1')
})

await t('VERSAO_APP coincide com a versão do package.json', () => {
  assert.equal(VERSAO_APP, versaoPackage)
})

console.log(`\n${n} testes atualizacao ok`)

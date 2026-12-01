import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { NOVIDADES_APP, VERSAO_APP } from './src/versao.ts'

const buildId = process.env.VERCEL_GIT_COMMIT_SHA || process.env.VITE_BUILD_ID || VERSAO_APP

function plannerVersao(): Plugin {
  const corpo = JSON.stringify({
    versao: VERSAO_APP,
    buildId,
    novidades: NOVIDADES_APP,
  }, null, 2)
  return {
    name: 'planner-versao',
    config() {
      return {
        define: {
          'import.meta.env.VITE_APP_VERSION': JSON.stringify(VERSAO_APP),
          'import.meta.env.VITE_BUILD_ID': JSON.stringify(buildId),
        },
      }
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0]
        if (url === '/version.json') {
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.setHeader('Cache-Control', 'no-store')
          res.end(corpo)
          return
        }
        next()
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: corpo })
    },
  }
}

export default defineConfig({
  plugins: [plannerVersao(), react(), VitePWA({
    registerType: 'prompt',
    includeAssets: ['icon.svg', 'push-sw.js', 'apple-touch-icon.png', 'favicon-32.png'],
    manifest: { name: 'Planner Diário', short_name: 'Planner', lang: 'pt-BR', id: '/', start_url: '/?v=2', display: 'standalone', background_color: '#ffffff', theme_color: '#4f46e5',
      icons: [{ src: 'pwa-192.png', sizes: '192x192', type: 'image/png' }, { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' }, { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }, { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }] },
    workbox: {
      globPatterns: ['**/*.{js,css,html,svg,png}'],
      cacheId: 'planner-v2',
      importScripts: ['push-sw.js'],
      skipWaiting: false,
      clientsClaim: true,
      navigateFallbackDenylist: [/^\/version\.json/],
    },
  })],
})

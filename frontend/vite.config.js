import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'

const proxyTarget = process.env.VITE_PROXY_TARGET || 'http://127.0.0.1:3000'

const attachProxyErrorHandler = (proxy) => {
  proxy.on('error', (err, req, res) => {
    console.error(`[Vite Proxy] Failed to reach backend (${proxyTarget}) for ${req.url}:`, err.code || err.message)
    if (res && !res.headersSent) {
      res.writeHead(503, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          success: false,
          code: 'BACKEND_UNAVAILABLE',
          message: 'Backend server is unavailable or still starting on port 3000.'
        })
      )
    }
  })
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
    proxy: {
      '/api': {
        target: proxyTarget,
        changeOrigin: true,
        timeout: 30000,
        proxyTimeout: 30000,
        configure: attachProxyErrorHandler
      },
      '/uploads': {
        target: proxyTarget,
        changeOrigin: true,
        timeout: 30000,
        proxyTimeout: 30000,
        configure: attachProxyErrorHandler
      }
    }
  }
})
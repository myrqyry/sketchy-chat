import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import fs from 'fs';
import { createLocalEmotePlugin } from './server/emote-vite';
import { createLocalOAuthPlugin } from './server/oauth-vite';
import { createLocalChatbusRelayPlugin } from './server/chatbus-relay-vite';

// pnpm stores dependencies in node_modules/.pnpm which links to global store
// Get the actual vtracer-wasm path regardless of pnpm or npm structure
function getVtracerWasmPath(): string | null {
  const possiblePaths = [
    path.resolve(__dirname, 'node_modules/vtracer-wasm/vtracer.wasm'),
    path.resolve(__dirname, 'node_modules/.pnpm/vtracer-wasm@0.1.0/node_modules/vtracer-wasm/vtracer.wasm'),
  ];
  
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) {
      return p;
    }
  }
  return null;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const base = mode === 'pages' ? '/sketchy-chat/' : '/';
  return {
  base,
  server: {
    port: 3000,
    host: '0.0.0.0',
    strictPort: true,
  },
  preview: {
    port: 3000,
    host: '0.0.0.0',
    strictPort: true,
  },
  plugins: [
    createLocalChatbusRelayPlugin(mode === 'pages' ? undefined : env.SKETCHY_STREAMERBOT_CONFIG),
    createLocalEmotePlugin(),
    createLocalOAuthPlugin({
      root: __dirname,
      clients: {
        youtube: {
          clientId: env.SKETCHY_YOUTUBE_CLIENT_ID ?? '',
          ...(env.SKETCHY_YOUTUBE_CLIENT_SECRET ? { clientSecret: env.SKETCHY_YOUTUBE_CLIENT_SECRET } : {}),
        },
      },
    }),
    react(), tailwindcss(), {
    name: 'copy-vtracer-wasm',
    buildStart: async () => {
      const wasmSource = getVtracerWasmPath();
      const wasmDest = path.resolve(__dirname, 'node_modules/vtracer-wasm/vtracer_bg.wasm');
      
      if (wasmSource && !fs.existsSync(wasmDest)) {
        console.log('[vite] Copying vtracer.wasm to vtracer_bg.wasm for compatibility');
        try {
          await fs.promises.mkdir(path.dirname(wasmDest), { recursive: true });
          await fs.promises.copyFile(wasmSource, wasmDest);
        } catch (err) {
          console.warn('[vite] Failed to copy WASM file:', err);
        }
      }
    }
  },
  VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['pwa-192x192.png', 'pwa-512x512.png', 'pwa-512x512-maskable.png', 'apple-touch-icon.png', 'emoji/noto/2728.svg'],
      manifest: {
        name: 'ScribbleChat',
        short_name: 'Scribble',
        description: 'Hand-drawn Twitch, Kick, and YouTube Live chat overlay',
        theme_color: '#0f1a0d',
        background_color: '#0f1a0d',
        display: 'standalone',
        scope: base,
        start_url: base,
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512x512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,wasm}', 'preview/*.gif'],
        // 4,000+ local SVGs should not cause thousands of downloads on first visit.
        // Icons used in chat are cached on demand instead.
        globIgnores: ['emoji/**'],
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/^\/api/],
        runtimeCaching: [
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin
              && /^\/(?:sketchy-chat\/)?emoji\/(?:noto|twemoji)\/[a-f0-9-]+\.svg$/i.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'local-emoji-svg', expiration: { maxEntries: 512, maxAgeSeconds: 2592000 } },
          },
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'google-fonts', expiration: { maxEntries: 30, maxAgeSeconds: 2592000 } },
          },
          {
            urlPattern: /^https:\/\/(.*\.twitch\.tv|.*\.betterttv\.net|.*\.7tv\.app|.*\.frankerfacez\.com).*/i,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'emote-cdn', expiration: { maxEntries: 100, maxAgeSeconds: 2592000 } },
          },
          {
            urlPattern: /^https:\/\/api\.twitch\.tv\/.*/i,
            handler: 'NetworkOnly',
          },
        ],
      },
      devOptions: { enabled: false, navigateFallback: 'index.html' },
    })],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    }
  },
  optimizeDeps: {
    include: ['vtracer-wasm']
  },
  build: {
    rollupOptions: {
      output: {
        assetFileNames: (assetInfo) => {
          if (assetInfo.name === 'vtracer_bg.wasm') {
            return 'assets/vtracer_bg.wasm';
          }
          return '[name][extname]';
        },
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('roughjs') || id.includes('rough-notation')) return 'rough';
            if (id.includes('gsap')) return 'gsap';
            if (id.includes('tmi.js')) return 'tmi';
            if (id.includes('vtracer-wasm')) return 'vtracer';
            if (id.includes('react') || id.includes('react-dom')) return 'react';
          }
        }
      }
    }
  }
  };
});

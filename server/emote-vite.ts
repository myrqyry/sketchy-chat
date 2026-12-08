import type { Plugin, PreviewServer, ViteDevServer } from 'vite';
import emoteApi from '../api/emote.ts';

/** The hosted and local previews share the exact allowlist, size checks,
 * media verification and credential-free fetch implementation. */
export function createLocalEmotePlugin(): Plugin {
  const attach = (server: ViteDevServer | PreviewServer) => {
    server.middlewares.use((req, res, next) => {
      const url = new URL(req.url ?? '/', 'http://localhost');
      if (url.pathname !== '/api/emote') { next(); return; }
      void (async () => {
        try {
          const response = await emoteApi.fetch(new Request(url, {method: req.method ?? 'GET'}));
          res.statusCode = response.status;
          for (const [name, value] of response.headers) res.setHeader(name, value);
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch {
          res.statusCode = 502;
          res.setHeader('Cache-Control', 'no-store');
          res.end('Emote origin unavailable');
        }
      })();
    });
  };
  return {name:'sketchy-local-emote', configureServer:attach, configurePreviewServer:attach};
}

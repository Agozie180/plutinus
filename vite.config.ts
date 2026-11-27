import { defineConfig, loadEnv } from 'vite';
import { issue } from './server/issuer.ts';

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  return {
    plugins: [{
      name: 'plutinus-local-issuer',
      configureServer(server) {
        server.middlewares.use('/api/play', async (req, res) => {
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store');
          if (req.method !== 'POST') {
            res.statusCode = 405;
            res.setHeader('Allow', 'POST');
            res.end(JSON.stringify({ error: 'Use POST.' }));
            return;
          }
          try {
            const buffers: Buffer[] = [];
            let size = 0;
            for await (const chunk of req) {
              const buffer = Buffer.from(chunk);
              size += buffer.length;
              if (size > 16_384) {
                res.statusCode = 413;
                res.end(JSON.stringify({ error: 'Request too large.' }));
                return;
              }
              buffers.push(buffer);
            }
            const { status, body } = await issue(JSON.parse(Buffer.concat(buffers).toString('utf8')), env);
            res.statusCode = status;
            res.end(JSON.stringify(body));
          } catch {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'The request could not be processed.' }));
          }
        });
      },
    }],
  };
});

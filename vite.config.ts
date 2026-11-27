import { defineConfig, loadEnv, type Connect } from 'vite';
import { issue } from './server/issuer.ts';
import { practice } from './src/campaign.ts';
import { isLesson, isTier } from './src/puzzles.ts';

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  const mountIssuer = ({ middlewares }: { middlewares: Connect.Server }) => {
    middlewares.use('/api/play', async (req, res) => {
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
        const input = JSON.parse(Buffer.concat(buffers).toString('utf8'));
        if (!env.PLUTINUS_ISSUER_KEY?.trim() && input?.action === 'start' && isLesson(input.lesson) && isTier(input.tier)) {
          res.end(JSON.stringify(practice(input.lesson, input.tier)));
          return;
        }
        const { status, body } = await issue(input, env);
        res.statusCode = status;
        res.end(JSON.stringify(body));
      } catch {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: 'The request could not be processed.' }));
      }
    });
  };
  return {
    plugins: [{
      name: 'plutinus-local-issuer',
      configureServer: mountIssuer,
      configurePreviewServer: mountIssuer,
    }],
  };
});

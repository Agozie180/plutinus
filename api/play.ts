import { issue } from '../server/issuer.ts';

type Request = { method?: string; body?: unknown };
type Response = { status(code: number): Response; json(body: unknown): void; setHeader(key: string, value: string): void };

export default async function play(req: Request, res: Response) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Use POST.' });
    return;
  }
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const result = await issue(body, process.env);
    res.status(result.status).json(result.body);
  } catch (error) {
    console.error('Plutinus issuer request failed', error instanceof Error ? error.name : 'Unknown error');
    res.status(400).json({ error: 'The request could not be processed.' });
  }
}

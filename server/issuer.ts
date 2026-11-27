import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Ed25519Keypair } from '@mysten/sui/keypairs/ed25519';
import { isLesson, isTier, makePuzzle, replay, type Lesson, type Tier } from '../src/puzzles.ts';
import { permitBytes, permitDomain } from '../src/proof.ts';

type Challenge = { id: string; seed: number; lesson: Lesson; tier: Tier };
type Environment = { PLUTINUS_ISSUER_KEY?: string; PLUTINUS_REGISTRY?: string };
const addressPattern = /^0x[0-9a-f]{64}$/i;

function readChallenge(token: unknown, macKey: string): Challenge | null {
  if (typeof token !== 'string' || token.length > 400 || !/^[\w-]+\.[\w-]+$/.test(token)) return null;
  const [body, signature] = token.split('.');
  const expected = createHmac('sha256', macKey).update(body).digest();
  const supplied = Buffer.from(signature, 'base64url');
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
  try {
    const challenge: Challenge = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return /^[0-9a-f]{32}$/.test(challenge.id) && isLesson(challenge.lesson) && isTier(challenge.tier) &&
      Number.isInteger(challenge.seed) && challenge.seed >= 0 && challenge.seed < 2 ** 32 ? challenge : null;
  } catch {
    return null;
  }
}

export async function issue(input: unknown, env: Environment) {
  const key = env.PLUTINUS_ISSUER_KEY?.trim();
  if (!key) return { status: 503, body: { error: 'The cabin service is offline.' } };
  if (!input || typeof input !== 'object') return { status: 400, body: { error: 'Invalid request.' } };
  const request = input as Record<string, unknown>;
  const macKey = createHmac('sha256', key).update('plutinus/challenge/v2').digest('hex');
  if (request.action === 'start' && isLesson(request.lesson) && isTier(request.tier)) {
    const challenge: Challenge = {
      id: randomBytes(16).toString('hex'),
      seed: randomBytes(4).readUInt32LE(),
      lesson: request.lesson,
      tier: request.tier,
    };
    const body = Buffer.from(JSON.stringify(challenge)).toString('base64url');
    const signature = createHmac('sha256', macKey).update(body).digest('base64url');
    return { status: 200, body: { ...challenge, token: body + '.' + signature } };
  }
  const registry = env.PLUTINUS_REGISTRY?.trim();
  if (request.action !== 'permit' || typeof request.player !== 'string' || !addressPattern.test(request.player)) {
    return { status: 400, body: { error: 'Invalid request.' } };
  }
  if (!registry || !addressPattern.test(registry)) return { status: 503, body: { error: 'Sui claiming is offline.' } };
  const challenge = readChallenge(request.token, macKey);
  if (!challenge || !replay(makePuzzle(challenge.lesson, challenge.tier, challenge.seed), request.actions)?.complete) {
    return { status: 422, body: { error: 'Finish the chore before claiming its gift.' } };
  }
  const expires = Date.now() + 10 * 60 * 1000;
  const signer = Ed25519Keypair.fromSecretKey(key);
  const bytes = permitBytes.serialize({
    domain: permitDomain, registry, player: request.player, lesson: challenge.lesson, tier: challenge.tier,
    completion: BigInt('0x' + challenge.id), expires,
  }).toBytes();
  const signature = Buffer.from(await signer.sign(bytes)).toString('base64');
  return { status: 200, body: { expires, signature } };
}

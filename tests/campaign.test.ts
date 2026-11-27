import test from 'node:test';
import assert from 'node:assert/strict';
import { Ed25519Keypair } from '@mysten/sui/keypairs/ed25519';
import { issue } from '../server/issuer.ts';
import { guides, makePuzzle, replay } from '../src/puzzles.ts';
import { permitBytes, permitDomain } from '../src/proof.ts';
import { solve } from './solution.ts';

test('every seeded level has a complete solution and a resumable intermediate state', () => {
  for (const tier of [0, 1] as const) {
    for (const { id } of guides) {
      for (let seed = 0; seed < 80; seed++) {
        const puzzle = makePuzzle(id, tier, Math.imul(seed + 10, 248309));
        const solution = solve(puzzle);
        assert.equal(replay(puzzle, solution.slice(0, 2))?.complete, false);
        assert.equal(replay(puzzle, solution)?.complete, true);
        assert.equal(replay(puzzle, [...solution, solution[0]]), null);
      }
    }
  }
});

test('rules reject mis-sorted delicates, rinsing dirty dishes, wrong place settings, and watered damp soil', () => {
  assert.equal(replay(makePuzzle(1, 1, 3), [{ verb: 'place', item: 'garment-4', target: 'lights' }]), null);
  assert.equal(replay(makePuzzle(2, 1, 3), [{ verb: 'place', item: 'plate-0', target: 'faucet' }]), null);
  assert.equal(replay(makePuzzle(3, 1, 3), [{ verb: 'place', item: 'fork-0', target: '0:knife' }]), null);
  const plants = makePuzzle(4, 1, 3);
  assert.equal(plants.lesson, 4);
  if (plants.lesson !== 4) throw new Error('Garden puzzle expected');
  const damp = plants.plants.find(({ need }) => need === 0)!;
  assert.equal(replay(plants, [{ verb: 'check', item: damp.id }, { verb: 'water', item: damp.id }]), null);
});

test('issuer rejects incomplete or tampered games and signs a wallet-bound permit for a valid game', async () => {
  const signer = Ed25519Keypair.generate();
  const player = Ed25519Keypair.generate().toSuiAddress();
  const registry = Ed25519Keypair.generate().toSuiAddress();
  const env = { PLUTINUS_ISSUER_KEY: signer.getSecretKey(), PLUTINUS_REGISTRY: registry };
  const start = await issue({ action: 'start', lesson: 2, tier: 1 }, env);
  assert.equal(start.status, 200);
  if (!('token' in start.body) || !start.body.token) throw new Error('Missing challenge');
  const ticket = start.body;
  const actions = solve(makePuzzle(2, 1, ticket.seed));
  const input = { action: 'permit', player, token: ticket.token, actions };
  assert.equal((await issue({ ...input, actions: actions.slice(0, -1) }, env)).status, 422);
  assert.equal((await issue({ ...input, token: 'x' + ticket.token }, env)).status, 422);
  const result = await issue(input, env);
  assert.equal(result.status, 200);
  if (!('signature' in result.body) || !result.body.signature) throw new Error('Missing permit');
  const bytes = permitBytes.serialize({
    domain: permitDomain, player, registry, lesson: 2, tier: 1, completion: BigInt('0x' + ticket.id), expires: result.body.expires,
  }).toBytes();
  const signature = Buffer.from(result.body.signature, 'base64');
  assert.equal(await signer.getPublicKey().verify(bytes, signature), true);
  bytes[bytes.length - 1] ^= 1;
  assert.equal(await signer.getPublicKey().verify(bytes, signature), false);
});

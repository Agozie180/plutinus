import { createDAppKit } from '@mysten/dapp-kit-core';
import { bcs } from '@mysten/sui/bcs';
import { ObjectError } from '@mysten/sui/client';
import { SuiGrpcClient } from '@mysten/sui/grpc';
import { Transaction } from '@mysten/sui/transactions';
import { fromBase64 } from '@mysten/sui/utils';
import { authorize, isAddress, type Gift, type Pending } from './campaign.ts';
import { deployment } from './deployment.ts';

const client = new SuiGrpcClient({ network: 'testnet', baseUrl: deployment.rpc });
export const kit = createDAppKit({
  networks: ['testnet'], createClient: () => client, storageKey: 'plutinus-wallet', slushWalletConfig: null,
});
const modulePath = deployment.packageId + '::rewards::';
const receipt = bcs.struct('Receipt', { player: bcs.Address, gift: bcs.Address });
const claimedEvent = bcs.struct('GiftClaimed', {
  player: bcs.Address, completion: bcs.u128(), lesson: bcs.u8(), tier: bcs.u8(), gift: bcs.Address,
});
export const ready = isAddress(deployment.packageId) && isAddress(deployment.registry);

async function findClaim(player: string, completion: bigint) {
  try {
    const { dynamicField } = await client.core.getDynamicField({
      parentId: deployment.registry, name: { type: 'u128', bcs: bcs.u128().serialize(completion).toBytes() },
    });
    const claim = receipt.parse(dynamicField.value.bcs);
    if (claim.player !== player) throw new Error('This gift was claimed by a different wallet.');
    return { address: player, objectId: claim.gift, digest: dynamicField.previousTransaction ?? undefined };
  } catch (error) {
    if (error instanceof ObjectError && error.reason === 'notFound') return null;
    throw error;
  }
}

export async function claimGift(gift: Gift, pending: (value?: Pending) => void) {
  const connection = kit.stores.$connection.get();
  if (!ready || !gift.ticket.token || !connection.isConnected) throw new Error('Connect a Sui Testnet wallet to claim.');
  const player = connection.account.address;
  if (gift.pending && gift.pending.address !== player) throw new Error('Reconnect the wallet that started this claim.');
  const { id, lesson, tier } = gift.ticket;
  const completion = BigInt('0x' + id);
  const existing = await findClaim(player, completion);
  if (existing) return existing;
  const permit = await authorize(gift, player);
  const tx = new Transaction();
  tx.moveCall({
    target: modulePath + 'claim',
    arguments: [
      tx.object(deployment.registry), tx.pure.u8(lesson), tx.pure.u8(tier), tx.pure.u128(completion),
      tx.pure.u64(permit.expires), tx.pure.vector('u8', fromBase64(permit.signature)), tx.object.clock(),
    ],
  });
  const signed = await kit.signTransaction({ transaction: tx, account: connection.account });
  const digest = await Transaction.from(signed.bytes).getDigest();
  pending({ address: player, digest });
  try {
    const result = await client.core.executeTransaction({
      transaction: fromBase64(signed.bytes), signatures: [signed.signature], include: { events: true },
    });
    if (result.$kind === 'FailedTransaction') {
      const recovered = await findClaim(player, completion);
      if (recovered) return recovered;
      pending();
      throw new Error('Sui did not complete the claim. Try again to request a fresh permit.');
    }
    const event = result.Transaction.events?.find(({ eventType }) => eventType === modulePath + 'GiftClaimed');
    if (event?.bcs) {
      const claim = claimedEvent.parse(event.bcs);
      if (claim.player === player && BigInt(claim.completion) === completion && claim.lesson === lesson && claim.tier === tier) {
        return { address: player, objectId: claim.gift, digest };
      }
    }
  } catch (error) {
    const recovered = await findClaim(player, completion).catch(() => null);
    if (recovered) return recovered;
    throw error;
  }
  const recovered = await findClaim(player, completion);
  if (recovered) return recovered;
  throw new Error('The network is still confirming the claim. Try again to check it.');
}

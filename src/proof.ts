import { bcs } from '@mysten/sui/bcs';

export const permitBytes = bcs.struct('Permit', {
  domain: bcs.vector(bcs.u8()),
  registry: bcs.Address,
  player: bcs.Address,
  lesson: bcs.u8(),
  tier: bcs.u8(),
  completion: bcs.u128(),
  expires: bcs.u64(),
});

export const permitDomain = new TextEncoder().encode('plutinus-gift-v2');

const testnet = {
  packageId: '0x3b05dca6dc0873a81cbdd75c0f705d008c2d0341154143c4eccd807fca5230cb',
  registry: '0xb836195ae2cd1f6fa4205e8ca773d2fd0476aaac2df0eaf72a94cbfcd0c73ec5',
};

export const deployment = {
  packageId: import.meta.env.VITE_SUI_PACKAGE_ID || testnet.packageId,
  registry: import.meta.env.VITE_SUI_REGISTRY || testnet.registry,
  rpc: import.meta.env.VITE_SUI_RPC || 'https://fullnode.testnet.sui.io:443',
};

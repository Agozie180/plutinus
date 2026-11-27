# Plutinus · Frostfall Cabin

Play as Lofi the Yeti’s son and help your family get their cabin ready for winter. Each chore teaches a practical skill through play. Finish the First Snow chapter to unlock Family Supper, where the guests, laundry, dishes, and plants need a little more care. Each successful round earns a family gift.

[Play in your browser](https://plutinus.vercel.app/) · [Square project logo](public/art/mark.png) · [Sui Testnet package](https://testnet.suivision.xyz/package/0x3b05dca6dc0873a81cbdd75c0f705d008c2d0341154143c4eccd807fca5230cb)

## Play

Choose a room on the cabin map or use the arrow keys, then start the selected chore from the journal. Use click, tap, keyboard, or drag and drop where supported. Save and return to suspend a chore. The story, individual rounds, and collection are saved in the browser.

- **Lofi, Laundry.** Inspect labels and sort garments into light, dark, and delicate loads.
- **Dad, Kitchen.** Scrape each plate, scrub the spots, rinse, and set the plate on the rack.
- **Grandma, Dining Room.** Fit dishes and utensils into a place setting for each guest.
- **Grandpa, Sunroom.** Check each pot’s soil, water at the base, and empty its saucer when it drains.

Guests can play the full story and equip a scarf from the Gift Room. To claim a keepsake on Sui, connect a Sui Wallet Standard wallet that supports Testnet. The wallet needs [test SUI](https://faucet.sui.io/) to pay for gas.

## How gifts work

The issuer assigns each round a seed and authenticates its challenge token. When a player requests a claim, the server reconstructs the puzzle and replays every action against the same rules used in the browser. For a complete chore, the server signs a short-lived permit bound to the challenge, chapter, registry, and wallet address.

The Move contract verifies the issuer signature and expiration, checks that the challenge has never been claimed, and transfers the gift to the signing wallet. Each gift records its lesson, chapter, title, giver, and description. The server validates gameplay rules. A scripted solution can still solve these educational puzzles.

## Run and verify

Use Node.js 22.16 or later and a recent Sui CLI.

```sh
npm ci
npm run dev
npm test
npm run build
sui move test --path chain --build-env testnet
```

The live build uses an issuer key stored in the server environment. To develop locally with full claiming, set `PLUTINUS_ISSUER_KEY` and `PLUTINUS_REGISTRY` in an ignored `.env.local` file. The issuer key must match the public key installed in the registry. With no issuer configured, the game offers offline practice when opening a chore.

For another deployment, publish the Move package, install an Ed25519 public key with `rewards::set_issuer`, and register gift metadata with `rewards::register_display` using system Display Registry `0xd` and the package Publisher. Set server environment variables for the new issuer and registry, then provide `VITE_SUI_PACKAGE_ID`, `VITE_SUI_REGISTRY`, and optionally `VITE_SUI_RPC` for the browser build. Vercel hosts the app and the `POST /api/play` endpoint.

The original raster illustrations are in `public/art`. To regenerate them, use Python with Pillow and aggdraw and run `python scripts/paint.py`.

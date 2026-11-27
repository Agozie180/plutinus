# Plutinus · Before Dinner

Explore an original 3D family house as Eli, the playable son. Walk up to Mom, Dad, Grandma, or Grandpa. They are in their rooms and ask Eli directly for help. Sort clothes in the utility room, wash plates at the kitchen sink, set the dining table, and tend the plants by the sunroom windows. Walk back to see what changed.

The family members hand their keepsakes to Eli after each chore. Lofi appears on a postcard he left on the fridge.

## Play locally

Use Node.js 22.16 or later and a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open the printed localhost URL. Use **WASD** or the arrow keys to walk Eli, drag to look around, and click the floor to walk to a visible spot. Click a relative or press **E** near one to talk. Select a room in **Notebook** for a guided walk to that family member. At a work surface, click or tap objects, or use **Tab** and **Enter** on their markers. Swipe or tap across dirt to scrub a dish. On touch screens, the movement buttons also walk Eli.

**Save & leave** keeps a chore in progress. The notebook lists the family’s requests and opens the Gift Room. Finishing the four jobs unlocks **Sunday Dinner**, with larger loads and more places to set.

## Gifts on Sui

Gameplay is available without credentials. With an issuer configured, completed tasks can also earn Sui Testnet collectibles. The issuer recreates the seeded chore and replays the recorded actions before signing a wallet-bound permit. Move verifies the signature, expiry, and one-time challenge ID before transferring a gift.

To use the existing registry, set its matching `PLUTINUS_ISSUER_KEY` and `PLUTINUS_REGISTRY` in the ignored `.env.local` file. Without them, new games earn keepsakes stored on the device. No gas or wallet is required to play.

## Verify

```sh
npm test
npm run build
npm run preview
```

The house layout, furniture, chore objects, and lighting are modeled in Three.js. The CC0 wood and wall textures come from Poly Haven and are bundled locally. [Wood Floor Deck](https://polyhaven.com/a/wood_floor_deck) · [Painted Plaster Wall](https://polyhaven.com/a/painted_plaster_wall)

# Plutinus · Before Dinner

Walk through an original 3D family house as Eli, a boy helping get dinner ready. Pick up clothes in the utility room, wash plates at the kitchen sink, set the dining table, and tend the plants by the sunroom windows. The objects stay where you put them, so you can walk back and see what changed.

Lofi appears on a postcard he left on the fridge. Eli’s mom, dad, and grandparents give him the chores and their keepsakes through notes and dialogue.

## Play locally

Use Node.js 22.16 or later and a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open the printed localhost URL. Use **WASD** or the arrow keys to walk, drag to look around, and click the floor to walk to a visible spot. Use **E** near a station or select the room in **Notebook** to walk there. On a touch screen, tap the floor or use the movement buttons, then drag to look. At a work surface, click or tap the objects, or use **Tab** and **Enter** on their interaction markers. Swipe or tap across dirt to scrub a dish.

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

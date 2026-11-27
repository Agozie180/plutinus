import { type Action, type Puzzle } from '../src/puzzles.ts';

export function solve(puzzle: Puzzle): Action[] {
  if (puzzle.lesson === 1) return puzzle.items.map(({ id, group }) => ({ verb: 'place', item: id, target: group }));
  if (puzzle.lesson === 2) return puzzle.plates.flatMap(({ id, spots }) => [
    { verb: 'place', item: id, target: 'compost' },
    ...spots.map((spot): Action => ({ verb: 'scrub', item: id, target: String(spot) })),
    { verb: 'place', item: id, target: 'faucet' },
    { verb: 'place', item: id, target: 'rack' },
  ]);
  if (puzzle.lesson === 3) return ['plate', 'fork', 'knife', 'cup'].flatMap((kind) =>
    puzzle.items.filter(({ group }) => group === kind).map(({ id }, i) => ({
      verb: 'place', item: id, target: i + ':' + kind,
    })),
  );
  return puzzle.plants.flatMap(({ id, need }): Action[] => [
    { verb: 'check', item: id },
    ...(need ? Array.from({ length: need }, (): Action => ({ verb: 'water', item: id })) : []),
    { verb: need ? 'drain' : 'skip', item: id },
  ]);
}

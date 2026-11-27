export type Tier = 0 | 1;
export type Lesson = 1 | 2 | 3 | 4;
export type Action = { verb: 'place' | 'scrub' | 'check' | 'water' | 'drain' | 'skip'; item: string; target?: string };
type Item = { id: string; label: string; icon: string; shade?: string; group: string };
type Plant = { id: string; label: string; icon: string; need: number };

export type Puzzle =
  | { lesson: 1; items: Item[] }
  | { lesson: 2; plates: { id: string; label: string; spots: number[] }[] }
  | { lesson: 3; diners: string[]; items: Item[] }
  | { lesson: 4; plants: Plant[] };

type Work = {
  placements: Record<string, string>;
  plates: Record<string, { stage: 'scrape' | 'scrub' | 'rinse' | 'rack' | 'clean'; cleaned: number[] }>;
  plants: Record<string, { checked: boolean; water: number; done: boolean }>;
  complete: boolean;
};

export const guides = [
  { id: 1 as const, room: 'Laundry', slug: 'laundry', person: 'Lofi', role: 'Mom', tone: 'lilac',
    title: 'Sort the Laundry', summary: 'Read care labels and sort the wash.', actions: 'Choose a garment, then choose a basket.',
    intro: ['Look at the clothes before you wash them. Light and dark colors need different baskets.', 'Check the tags this time, too. Delicates go into their own basket, whatever color they are.'],
    lesson: 'Read care labels before washing. Set delicates aside, then sort the rest into lights and darks.',
    ready: 'The wash is sorted',
    family: ['“The snow’s getting heavier. Can you help me sort the clothes before we settle in?”', '“Everyone left their scarves by the door. This load has a few pieces that need extra care.”'],
    giftNote: ['“I saved this scarf for your first snow. Try it on.”', '“I used the colors we saw in the northern lights.”'],
    atHome: 'Find the care tag on a shirt you wear. See whether it calls for a cold wash, a gentle cycle, or hand washing.',
    gifts: [['Winter Scarf', 'scarf'], ['Aurora Scarf', 'scarf']] },
  { id: 2 as const, room: 'Kitchen', slug: 'dishes', person: 'Dad', role: 'Dad', tone: 'sky',
    title: 'Wash the Dishes', summary: 'Scrape, scrub, rinse, and dry.', actions: 'Follow each plate from food scraps to the drying rack.',
    intro: ['Let’s clean the plates we used for breakfast.', 'Dinner left a full stack of plates. We’ll get them clean one at a time.'],
    lesson: 'Scrape off leftovers, scrub in warm soapy water, rinse with clean water, then air-dry.',
    ready: 'Clean plates on the rack',
    family: ['“I’ll put the kettle on while you tackle the breakfast dishes.”', '“Grandma brought an extra plate. Keep the clean ones on the rack and we can make cocoa when you’re done.”'],
    giftNote: ['“That mug is yours. It’s just the right size for cocoa.”', '“See the star? I painted it for our next cocoa night.”'],
    atHome: 'After a meal, help clear a plate and put it in the drying rack after it has been washed and rinsed.',
    gifts: [['Cocoa Mug', 'mug'], ['Starlight Mug', 'mug']] },
  { id: 3 as const, room: 'Dining Room', slug: 'table', person: 'Grandma', role: 'Grandma', tone: 'peach',
    title: 'Set the Table', summary: 'Make a place for everyone.', actions: 'Choose an item, then place it at an empty spot.',
    intro: ['Two guests are coming in from the snow. Set a place for each of them.', 'Three guests are on their way. Remember where each fork, knife, plate, and cup goes.'],
    lesson: 'Center each plate. The fork goes on the left, the knife on the right, and a cup above the knife.',
    ready: 'A place for everyone',
    family: ['“A warm table is the first thing I want to see when I come in from the cold.”', '“Three this time. Look around the table before we call everyone in.”'],
    giftNote: ['“You made room for us. I saved you the first slice.”', '“I brought a whole pie this time. Put it right in the middle.”'],
    atHome: 'Count the people eating with you and set one place per person. Look from their seat to check the left and right sides.',
    gifts: [['Berry Pie', 'pie'], ['Supper Pie', 'pie']] },
  { id: 4 as const, room: 'Sunroom', slug: 'plants', person: 'Grandpa', role: 'Grandpa', tone: 'mint',
    title: 'Water the Plants', summary: 'Give each plant just what it needs.', actions: 'Check each pot before deciding whether to water it.',
    intro: ['One of these plants may still have damp soil. Feel the soil before you pick up the watering can.', 'The bigger pots need more water. Check the soil and watch for the first drops in each saucer.'],
    lesson: 'Check the soil, water slowly at the base when needed, and empty the saucer after the pot drains.',
    ready: 'The sunroom is tended',
    family: ['“These pots can spend all winter here if we look after them.”', '“Some of the little pots dry out faster than the big ones. Feel each one before you water.”'],
    giftNote: ['“That little sprout can live by your window. I’ll show you how to care for it.”', '“This fern has a new leaf. Come tell me when you spot the next one.”'],
    atHome: 'Ask which plant you can help care for. Feel the top layer of soil and check the care instructions before watering.',
    gifts: [['Little Sprout', 'sprout'], ['Winter Fern', 'sprout']] },
] as const;

export const chapters = [
  { title: 'First Snow', description: 'Get all four rooms ready before the family comes in.', finish: 'The cabin is ready for the first snowfall.' },
  { title: 'Family Supper', description: 'Get the cabin ready for guests using the skills you learned.', finish: 'Supper is served. You made it happen.' },
] as const;

export function isLesson(value: unknown): value is Lesson {
  return value === 1 || value === 2 || value === 3 || value === 4;
}

export function isTier(value: unknown): value is Tier {
  return value === 0 || value === 1;
}

export function makePuzzle(lesson: Lesson, tier: Tier, seed: number): Puzzle {
  let state = seed >>> 0;
  const random = (size: number) => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return Math.floor((state / 2 ** 32) * size);
  };
  const shuffle = <T>(items: T[]) => {
    for (let index = items.length - 1; index > 0; index--) {
      const next = random(index + 1);
      [items[index], items[next]] = [items[next], items[index]];
    }
    return items;
  };
  if (lesson === 1) {
    const items = [
      ['Ivory tee', 'shirt', '#fff5de', 'lights'], ['Mint socks', 'socks', '#c5ecd8', 'lights'],
      ['Navy sweater', 'shirt', '#526495', 'darks'], ['Plum socks', 'socks', '#92588b', 'darks'],
      ['Silk scarf', 'scarf', '#e9a8b9', 'delicates'], ['Wool hat', 'hat', '#65598e', 'delicates'],
      ['Pale linen', 'shirt', '#c4daff', 'lights'], ['Denim shorts', 'shorts', '#52799e', 'darks'],
    ];
    return { lesson, items: shuffle(items.slice(0, tier ? 8 : 4).map(([label, icon, shade, group], index) => ({
      id: 'garment-' + index, label, icon, shade, group,
    }))) };
  }
  if (lesson === 2) {
    return { lesson, plates: ['Breakfast plate', 'Side plate', ...(tier ? ['Supper plate'] : [])].map((label, index) => ({
      id: 'plate-' + index, label, spots: shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, tier ? 6 : 4),
    })) };
  }
  if (lesson === 3) {
    const diners = shuffle(['Mom', 'Dad', 'Grandma', 'Grandpa']).slice(0, tier ? 3 : 2);
    const items = diners.flatMap((_, seat) =>
      ['plate', 'fork', 'knife', 'cup'].map((group) => ({
        id: group + '-' + seat, label: group.charAt(0).toUpperCase() + group.slice(1), group, icon: group,
      })),
    );
    return { lesson, diners, items: shuffle(items) };
  }
  const names = ['Holly', 'Fern', 'Ivy', 'Winter Mint', 'Spruce'];
  const wet = random(tier ? 5 : 3);
  return { lesson, plants: names.slice(0, tier ? 5 : 3).map((label, index) => ({
    id: 'pot-' + index, label, icon: 'plant', need: index === wet ? 0 : tier ? 1 + random(3) : 1,
  })) };
}

export function newWork(puzzle: Puzzle): Work {
  return {
    placements: {},
    plates: puzzle.lesson === 2 ? Object.fromEntries(puzzle.plates.map(({ id }) => [id, { stage: 'scrape', cleaned: [] }])) : {},
    plants: puzzle.lesson === 4 ? Object.fromEntries(puzzle.plants.map(({ id }) => [id, { checked: false, water: 0, done: false }])) : {},
    complete: false,
  };
}

type Result = { ok: true; state: Work; message: string } | { ok: false; message: string };
const wrong = (message: string): Result => ({ ok: false, message });
const right = (state: Work, message: string): Result => ({ ok: true, state, message });

export function playAction(puzzle: Puzzle, work: Work, action: Action): Result {
  const { verb, item, target } = action;
  if (work.complete) return wrong('This chore is finished.');
  if (puzzle.lesson === 1 || puzzle.lesson === 3) {
    const source = puzzle.items.find(({ id }) => id === item);
    if (verb !== 'place' || !source || !target || work.placements[item]) return wrong('Choose an item from the tray.');
    if (puzzle.lesson === 1 && source.group !== target) {
      return wrong(source.group === 'delicates' ? 'That care tag says to wash this item as a delicate.' : `This one belongs with the ${source.group}.`);
    }
    if (puzzle.lesson === 3) {
      const [seat, slot] = target.split(':');
      if (!/^[0-2]$/.test(seat) || Number(seat) >= puzzle.diners.length || slot !== source.group ||
          Object.values(work.placements).includes(target) || target !== seat + ':' + slot) {
        return wrong('Plates go in the middle, forks left, knives right, and cups above the knives.');
      }
    }
    const placements = { ...work.placements, [item]: target };
    return right({ ...work, placements, complete: Object.keys(placements).length === puzzle.items.length },
      puzzle.lesson === 1 ? 'Into the ' + target + ' basket.' : 'One more place ready.');
  }
  if (puzzle.lesson === 2) {
    const plate = puzzle.plates.find(({ id }) => id === item);
    if (!plate) return wrong('Choose a plate from the stack.');
    const current = work.plates[item];
    let next = current;
    if (current.stage === 'scrape' && verb === 'place' && target === 'compost') next = { ...current, stage: 'scrub' };
    else if (current.stage === 'scrub' && verb === 'scrub' && target && /^[0-7]$/.test(target)) {
      const spot = Number(target);
      if (!plate.spots.includes(spot) || current.cleaned.includes(spot)) return wrong('Scrub one of the remaining spots.');
      const cleaned = [...current.cleaned, spot];
      next = { cleaned, stage: cleaned.length === plate.spots.length ? 'rinse' : 'scrub' };
    } else if (current.stage === 'rinse' && verb === 'place' && target === 'faucet') next = { ...current, stage: 'rack' };
    else if (current.stage === 'rack' && verb === 'place' && target === 'rack') next = { ...current, stage: 'clean' };
    if (next === current) return wrong('Scrape, scrub, rinse, then place the plate in the drying rack.');
    const plates = { ...work.plates, [item]: next };
    const messages = { scrape: '', scrub: 'Use the sponge on every spot.', rinse: 'The grime is off. Rinse away the soap.', rack: 'Put the clean plate in the rack to dry.', clean: 'Plate clean and drying.' };
    return right({ ...work, plates, complete: Object.values(plates).every(({ stage }) => stage === 'clean') }, messages[next.stage]);
  }
  const plant = puzzle.plants.find(({ id }) => id === item);
  if (!plant) return wrong('Choose a plant.');
  const current = work.plants[item];
  if (current.done) return wrong('This plant is taken care of.');
  let next = current;
  let message = '';
  if (verb === 'check' && !current.checked) {
    next = { ...current, checked: true };
    message = plant.need ? 'The soil feels dry. Water slowly at the base.' : 'The soil is still damp. Leave this pot for later.';
  } else if (!current.checked) return wrong('Feel the top of the soil first.');
  else if (verb === 'skip' && !plant.need) {
    next = { ...current, done: true };
    message = 'Leave the damp soil as it is.';
  } else if (verb === 'water' && current.water < plant.need) {
    next = { ...current, water: current.water + 1 };
    message = next.water === plant.need ? 'Water reached the saucer. Empty it to finish.' : 'Give it another small pour.';
  } else if (verb === 'drain' && plant.need && current.water === plant.need) {
    next = { ...current, done: true };
    message = 'Saucer empty. This plant is ready.';
  } else if (!plant.need) return wrong('This soil is still damp. It can wait.');
  else return wrong(current.water === plant.need ? 'Stop watering once you see drops in the saucer.' : 'Give dry soil a little water first.');
  const plants = { ...work.plants, [item]: next };
  return right({ ...work, plants, complete: Object.values(plants).every(({ done }) => done) }, message);
}

export function replay(puzzle: Puzzle, actions: unknown) {
  if (!Array.isArray(actions) || actions.length > 64) return null;
  let work = newWork(puzzle);
  for (const action of actions) {
    if (!action || typeof action !== 'object' || typeof action.item !== 'string' || action.item.length > 40 ||
        (action.target !== undefined && (typeof action.target !== 'string' || action.target.length > 40))) return null;
    const result = playAction(puzzle, work, action);
    if (!result.ok) return null;
    work = result.state;
  }
  return work;
}

import { icon } from './icons.ts';
import { guides, type Action, type Puzzle, type newWork } from './puzzles.ts';
import type { Ticket } from './campaign.ts';

type Work = ReturnType<typeof newWork>;
export type WorkshopView = { selected: string; message: string; error: boolean; checkedTag: string };

function art(name: string) {
  return `<img class="piece-art" src="/art/piece-${name}.webp" width="64" height="64" alt="">`;
}

function token(id: string, label: string, picture: string, selected: string, data = '') {
  return `<button type="button" class="piece ${id === selected ? 'chosen' : ''}" data-piece="${id}" aria-pressed="${id === selected}" ${data}>${art(picture)}<span>${label}</span></button>`;
}

function move(label: string, verb: Action['verb'], item: string, target = '', picture?: string) {
  return `<button type="button" class="work-button" data-verb="${verb}" data-item="${item}" data-target="${target}">${picture ? art(picture) : ''}${label}</button>`;
}

function laundry(puzzle: Extract<Puzzle, { lesson: 1 }>, work: Work, view: WorkshopView, tier: number) {
  const selected = puzzle.items.find(({ id }) => id === view.selected && !work.placements[id]);
  const baskets = tier ? ['lights', 'darks', 'delicates'] : ['lights', 'darks'];
  return `<div class="laundry-work ${selected ? 'holding-piece' : ''}">
    <div class="station-title"><h3>Clothes pile</h3><span>${Object.keys(work.placements).length}/${puzzle.items.length} sorted</span></div>
    <div class="piece-tray">${puzzle.items.filter(({ id }) => !work.placements[id]).map(({ id, label }) =>
      token(id, label, id, view.selected, 'draggable="true"')).join('')}</div>
    <div class="care-tag">
      ${selected ? `<strong>${selected.label}</strong><button class="text-link" type="button" aria-expanded="${view.checkedTag === selected.id}" data-care="${selected.id}">${icon('light', 17)} Read care label</button>` : '<span>Tap a garment to read its label, or drag it into a basket.</span>'}
      ${selected && view.checkedTag === selected.id ? `<span class="tag-note">${selected.group === 'delicates' ? 'Hand wash gently · Delicates' : 'Machine wash · Sort by color'}</span>` : ''}
    </div>
    <div class="baskets" style="--baskets:${baskets.length}">${baskets.map((id) => {
      const sorted = puzzle.items.filter((item) => work.placements[item.id] === id);
      return `<button class="dropzone basket basket-${id}" type="button" data-drop="${id}">
        <span class="basket-pile" aria-hidden="true">${sorted.map((item) => art(item.id)).join('')}</span>
        ${art('basket')}<strong>${id}</strong><small>${sorted.length} sorted</small>
      </button>`;
    }).join('')}</div>
  </div>`;
}

function dishes(puzzle: Extract<Puzzle, { lesson: 2 }>, work: Work, view: WorkshopView) {
  const plate = puzzle.plates.find(({ id }) => id === view.selected) ?? puzzle.plates.find(({ id }) => work.plates[id].stage !== 'clean') ?? puzzle.plates[0];
  const { stage, cleaned } = work.plates[plate.id];
  const clean = puzzle.plates.filter(({ id }) => work.plates[id].stage === 'clean');
  const marks = [[35, 29], [55, 27], [72, 36], [30, 49], [50, 48], [69, 57], [40, 69], [60, 73]];
  const labels = { scrape: 'Scrape', scrub: 'Scrub', rinse: 'Rinse', rack: 'Dry' };
  return `<div class="sink-work">
    <div class="station-title"><h3>Dish station</h3><span>${clean.length}/${puzzle.plates.length} on the rack</span></div>
    <div class="plate-picker">${puzzle.plates.map(({ id, label }) => token(id, label, work.plates[id].stage === 'clean' ? 'check' : 'plate', plate.id)).join('')}</div>
    <div class="sink"><div class="faucet" aria-hidden="true"></div><div class="work-plate stage-${stage}">
      ${stage === 'scrape' ? '<span class="plate-scraps" aria-hidden="true">✦ ✧ ✦</span>' : ''}
      ${stage === 'scrub' ? plate.spots.map((spot) => {
        const position = `--x:${marks[spot][0]}%;--y:${marks[spot][1]}%`;
        return cleaned.includes(spot) ? `<span class="clean-spot" aria-hidden="true" style="${position}">✧</span>`
          : `<button class="grime" type="button" aria-label="Scrub spot ${spot + 1}" data-verb="scrub" data-item="${plate.id}" data-target="${spot}" style="${position}"></button>`;
      }).join('') : ''}
      ${stage === 'rinse' ? '<span class="soap" aria-hidden="true">○ ○<br>○</span>' : ''}
      ${stage === 'rack' || stage === 'clean' ? '<span class="shine" aria-hidden="true">✦</span>' : ''}
    </div><div class="drying-rack" aria-hidden="true">${clean.map(() => art('plate')).join('')}<span>Drying rack</span></div></div>
    <div class="work-controls">
      ${stage === 'scrape' ? move('Scrape into compost', 'place', plate.id, 'compost', 'basket')
        : stage === 'rinse' ? move('Rinse under the faucet', 'place', plate.id, 'faucet', 'drop')
        : stage === 'rack' ? move('Put on the drying rack', 'place', plate.id, 'rack', 'plate')
        : stage === 'scrub' ? `<p>Swipe across the spots or tap them. ${cleaned.length}/${plate.spots.length} scrubbed.</p>`
        : '<p>Clean and drying. Choose another plate.</p>'}
    </div>
    <div class="stage-line">${Object.entries(labels).map(([key, label]) => '<span class="' + (key === stage ? 'current' : '') + '">' + label + '</span>').join('')}</div>
  </div>`;
}

function table(puzzle: Extract<Puzzle, { lesson: 3 }>, work: Work, view: WorkshopView) {
  const available = puzzle.items.filter(({ id }) => !work.placements[id]);
  const selected = available.find(({ id }) => id === view.selected);
  return `<div class="table-work ${selected ? 'holding-piece' : ''}">
    <div class="station-title"><h3>Sideboard</h3><span>${Object.keys(work.placements).length}/${puzzle.items.length} placed</span></div>
    <div class="piece-tray table-tray">${['plate', 'fork', 'knife', 'cup'].map((group) => {
      const items = available.filter((item) => item.group === group);
      return items.length ? token(items[0].id, items[0].label + ' × ' + items.length, group, view.selected, 'draggable="true"') : '';
    }).join('')}</div>
    ${selected ? `<p class="in-hand">${selected.label} in hand. Choose an empty spot.</p>` : '<p class="in-hand">Drag from the sideboard or choose an item and tap a place.</p>'}
    <div class="dining-table" style="--seats:${puzzle.diners.length}">
      ${puzzle.diners.map((diner, seat) => `<div class="place-setting"><strong>${diner}</strong><div class="place-mat">
        ${[['cup', 'Top right'], ['fork', 'Left'], ['plate', 'Center'], ['knife', 'Right']].map(([group, position]) => {
          const id = seat + ':' + group;
          const filled = Object.values(work.placements).includes(id);
          return `<button class="setting-slot slot-${group} dropzone ${filled ? 'filled-slot' : ''}" type="button" data-drop="${id}" aria-label="${diner}, ${position}${filled ? ', filled' : ''}" ${filled ? 'disabled' : ''}>${filled ? art(group) : '<span>+</span>'}</button>`;
        }).join('')}</div></div>`).join('')}
    </div>
  </div>`;
}

function garden(puzzle: Extract<Puzzle, { lesson: 4 }>, work: Work, view: WorkshopView) {
  const plant = puzzle.plants.find(({ id }) => id === view.selected) ?? puzzle.plants.find(({ id }) => !work.plants[id].done) ?? puzzle.plants[0];
  const current = work.plants[plant.id];
  const overflow = Boolean(plant.need && current.water === plant.need);
  return `<div class="garden-work">
    <div class="station-title"><h3>Plant shelf</h3><span>${Object.values(work.plants).filter(({ done }) => done).length}/${puzzle.plants.length} tended</span></div>
    <div class="plant-picker">${puzzle.plants.map(({ id, label }) => token(id, label, work.plants[id].done ? 'check' : 'plant', plant.id)).join('')}</div>
    <div class="plant-care">
      <div class="plant-pot ${overflow ? 'draining' : ''} ${current.water ? 'watered' : ''}">${art('plant')}<div class="saucer"></div>${current.water && !current.done ? '<span class="plant-drop" aria-hidden="true">' + art('drop') + '</span>' : ''}</div>
      <div><h3>${plant.label}</h3>
        <p>${current.done ? 'Tended' : !current.checked ? 'Soil unchecked' : plant.need === 0 ? 'Soil still damp' : overflow ? 'Water in the saucer' : current.water ? 'Watering slowly' : 'Topsoil is dry'}</p>
        <div class="work-controls plant-controls">
          ${current.done ? '<span class="plant-done">' + icon('check', 18) + ' Care complete</span>' : !current.checked ? move('Feel the soil', 'check', plant.id)
            : move('Water at the base', 'water', plant.id, '', 'drop') + move('Leave for later', 'skip', plant.id) + move('Empty saucer', 'drain', plant.id)}
        </div></div>
    </div>
  </div>`;
}

export function workshop(ticket: Ticket, puzzle: Puzzle, work: Work, view: WorkshopView) {
  const guide = guides[ticket.lesson - 1];
  const contents = puzzle.lesson === 1 ? laundry(puzzle, work, view, ticket.tier)
    : puzzle.lesson === 2 ? dishes(puzzle, work, view) : puzzle.lesson === 3 ? table(puzzle, work, view) : garden(puzzle, work, view);
  return `<section class="workshop tone-${guide.tone}" aria-labelledby="work-title">
    <header class="work-header"><div class="work-title"><img class="guide-avatar" src="/art/${guide.slug}-avatar.webp" width="60" height="60" alt=""><div>
      <div class="person">${guide.person} · ${guide.room}</div><h1 id="work-title" tabindex="-1">${guide.title}</h1></div></div>
      <button type="button" class="text-link back-link" data-go="cabin">Save &amp; return</button>
    </header>
    <div class="guide-line"><span class="guide-speech">${guide.intro[ticket.tier]}</span><p>${guide.actions}</p></div>
    ${contents}<p id="work-feedback" class="work-feedback ${view.error ? 'wrong' : ''}" role="status">${view.message || ' '}</p>
  </section>`;
}

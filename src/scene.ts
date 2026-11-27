import { chapters, guides, type Lesson, type Tier } from './puzzles.ts';
import { chapterCount, type Campaign, type Gift } from './campaign.ts';
import { icon } from './icons.ts';

function completed(campaign: Campaign, lesson: Lesson, tier = campaign.tier) {
  return campaign.gifts.some((gift) => !gift.old && gift.ticket.lesson === lesson && gift.ticket.tier === tier);
}

export function cabin(campaign: Campaign, previous: Lesson, waiting: boolean, message: string) {
  const { tier, room } = campaign;
  const guide = guides[room - 1];
  const count = chapterCount(campaign, tier);
  const firstDone = chapterCount(campaign, 0) === 4;
  const finished = completed(campaign, room);
  const draft = campaign.drafts.some(({ ticket }) => ticket.lesson === room && ticket.tier === tier);
  const equipped = campaign.gifts.find(({ ticket }) => ticket.id === campaign.equipped);
  const next = guides.find(({ id }) => id === room && !completed(campaign, id)) ?? guides.find(({ id }) => !completed(campaign, id));
  const nextDraft = next && campaign.drafts.some(({ ticket }) => ticket.lesson === next.id && ticket.tier === tier);
  const completedRooms = new Set(guides.filter(({ id }) => completed(campaign, id)).map(({ id }) => id));
  return `<section class="world" aria-labelledby="world-title">
    <div class="world-banner ${tier ? 'supper-banner' : ''} ${count === 4 ? 'cabin-complete' : ''}">
      ${tier === 0 && count < 4 ? '<div class="world-snow" aria-hidden="true"></div>' : ''}
      <div class="world-copy">
        <div class="hero-label">${icon('snow', 15)} ${tier === 0 ? 'CHAPTER ONE · FIRST SNOW' : 'CHAPTER TWO · FAMILY SUPPER'}</div>
        <h1 id="world-title" tabindex="-1">Frostfall Cabin</h1>
        <p>${count === 4 ? chapters[tier].finish : tier === 0
          ? 'The first snow is falling. Help Lofi and your family get their cabin ready for the night.'
          : 'The guests are on their way. Help your family get supper ready before they arrive.'}</p>
        ${next ? `<button class="button primary story-play" data-begin="${next.id}" type="button" ${waiting ? 'disabled' : ''}>
          ${waiting ? 'Opening…' : nextDraft ? 'Resume ' + next.room.toLowerCase() + ' chore' : 'Help ' + next.person} ${icon('arrow', 18)}
        </button>` : '<button class="button primary story-play" type="button" data-ending>Watch chapter ending ' + icon('arrow', 18) + '</button>'}
      </div>
    </div>
    <div class="world-layout">
      <section class="cabin-map" aria-labelledby="map-title">
        <div class="map-heading">
          <div><h2 id="map-title">Inside the cabin</h2><p>Put each room in order to bring the family together.</p></div>
          <span class="map-help"><span class="pointer-help">Pick a room</span><span class="keyboard-help"> or use arrow keys and <kbd>E</kbd></span></span>
        </div>
        <div class="map-board" data-map-room="${room}" data-previous-room="${previous}" data-evening="${tier}">
          ${guides.map((person) => {
            const ready = completedRooms.has(person.id);
            return `
            <button class="room tone-${person.tone} ${ready ? 'ready-room' : 'waiting-room'}" type="button" data-room="${person.id}"
              aria-pressed="${person.id === room}" aria-label="${person.room}, ${person.person}${ready ? ', finished' : ''}">
              <img class="room-paint" src="/art/room-${person.slug}${ready ? '-ready' : ''}.webp" width="672" height="344" alt="">
              <span class="room-name"><span class="room-dot"></span>${person.room}</span>
              <img class="room-avatar" src="/art/${person.slug}-avatar.webp" width="42" height="42" alt="">
              ${ready ? '<span class="room-check" aria-hidden="true">' + icon('check', 16) + '</span>'
                : '<span class="room-quest" aria-hidden="true">!</span>'}
              ${ready ? '<span class="room-ready-label">' + person.ready + '</span>' : ''}
            </button>`;
          }).join('')}
          <div class="player" role="img" aria-label="${equipped ? 'Yeti wearing ' + guides[0].gifts[equipped.ticket.tier][0] : 'Your Yeti'}">
            <img src="/art/yeti${equipped ? equipped.ticket.tier ? '-aurora' : '-winter' : ''}.webp" width="96" height="119" alt="">
            <span>YOU</span>
          </div>
        </div>
      </section>
      <aside class="journal" aria-labelledby="journal-title">
        <div class="journal-heading"><span class="heading-icon">${icon('star', 21)}</span><div><h2 id="journal-title">Chore journal</h2><p>${count} of 4 rooms ready</p></div></div>
        <div class="chapters" aria-label="Chapters">
          ${chapters.map(({ title }, i) => `<button type="button" data-tier="${i}" aria-pressed="${tier === i}" ${i && !firstDone ? 'disabled' : ''}><span>${title}</span><small>${i && !firstDone ? 'Locked' : chapterCount(campaign, i as Tier) + '/4'}</small></button>`).join('')}
        </div>
        <div class="journal-progress">
          <span>${chapters[tier].description}</span><progress value="${count}" max="4" aria-label="${count} of four rooms ready"></progress>
        </div>
        <div class="room-detail tone-${guide.tone}">
          <div class="detail-top"><img src="/art/${guide.slug}-avatar.webp" width="41" height="41" alt=""><div><div class="person">${guide.person === 'Lofi' ? 'Lofi · Mom' : guide.person}</div><h3>${guide.title}</h3></div></div>
          <p class="family-quote">${finished ? guide.ready + '.' : guide.family[tier]}</p>
          <button class="button dark" type="button" data-begin="${room}" ${waiting ? 'disabled' : ''}>${waiting ? 'Opening…' : draft ? 'Resume chore' : finished ? 'Play again' : 'Start chore'} ${icon('arrow', 18)}</button>
        </div>
        ${message ? `<div class="notice room-notice" role="status">${message}<button class="text-link" type="button" data-practice="${room}">Play offline practice</button></div>` : ''}
      </aside>
    </div>
  </section>`;
}

export function collection(campaign: Campaign, claiming: string, online: boolean) {
  const found = new Set(campaign.gifts.filter((gift) => !gift.old).map(({ ticket }) => ticket.lesson + ':' + ticket.tier)).size;
  const learned = guides.filter(({ id }) => campaign.gifts.some(({ old, ticket }) => !old && ticket.lesson === id));
  return `<section class="gift-page" aria-labelledby="gifts-title">
    <div class="gift-hero"><div><span class="hero-label">${icon('gift', 16)} FAMILY KEEPSAKES</span>
      <h1 id="gifts-title" tabindex="-1">Gift Room</h1><p>Every successful chore brings home a gift. Wear a scarf around the cabin or claim a keepsake on Sui Testnet.</p></div>
      <img src="/art/gift-room.webp" width="480" height="260" alt=""></div>
    <div class="section-heading">
      <div class="section-title"><span class="heading-icon">${icon('gift', 23)}</span><div><h2>On your shelves</h2>
        <p>${found} / 8 keepsakes discovered · ${campaign.gifts.filter(({ mark }) => mark).length} on Sui</p></div></div>
      <a class="text-link faucet" href="https://faucet.sui.io/" target="_blank" rel="noopener">Get test SUI ${icon('external', 15)}</a>
    </div>
    <p id="claim-status" class="notice" role="status" hidden></p>
    ${!campaign.gifts.length ? '<div class="empty-room"><span>' + icon('gift', 32) + '</span><h3>Your shelves are waiting</h3><p>Finish a chore to bring a gift home.</p><a class="button dark" href="#cabin">Back to the cabin ' + icon('arrow', 17) + '</a></div>'
      : '<div class="cards gift-grid">' + [...campaign.gifts].reverse().map((gift) => giftCard(gift, campaign, claiming, online)).join('') + '</div>'}
    ${learned.length ? `<section class="field-guide" aria-labelledby="field-guide-title">
      <div class="section-title"><span class="heading-icon">${icon('light', 23)}</span><div><h2 id="field-guide-title">Try it at home</h2><p>Tips from the chores you’ve learned.</p></div></div>
      <div class="field-notes">${learned.map((guide) => `<details class="tone-${guide.tone}">
        <summary><img src="/art/${guide.slug}-avatar.webp" width="30" height="30" alt=""><span>${guide.title}</span></summary>
        <p class="field-lesson">${guide.lesson}</p><p>${guide.atHome}</p>
      </details>`).join('')}</div>
    </section>` : ''}
  </section>`;
}

function giftCard(gift: Gift, campaign: Campaign, claiming: string, online: boolean) {
  const { lesson, tier, id, token } = gift.ticket;
  const guide = guides[lesson - 1];
  const [title, image] = guide.gifts[tier];
  const equipped = campaign.equipped === id;
  return `<article class="gift-card tone-${guide.tone}">
      <div class="gift-art ${tier ? 'special-gift' : ''}"><img src="/art/${image}${tier ? '-supper' : ''}.webp" width="300" height="228" alt=""></div>
      <div class="gift-body"><div class="person"><img src="/art/${guide.slug}-avatar.webp" width="25" height="25" alt="">From ${guide.person}</div>
      <h3>${title}</h3><p>${gift.old ? 'First edition' : chapters[tier].title}</p>
      ${lesson === 1 ? '<button class="equip-button" type="button" data-equip="' + id + '" aria-pressed="' + equipped + '">' + (equipped ? 'Wearing this scarf' : 'Wear scarf') + '</button>' : ''}
      ${gift.mark ? '<a class="card-button on-chain" href="https://testnet.suivision.xyz/object/' + gift.mark.objectId + '" target="_blank" rel="noopener">View on Sui ' + icon('external', 16) + '</a>'
        : token ? '<button class="card-button" type="button" data-claim="' + id + '" ' + (claiming || !online ? 'disabled' : '') + '>' + (claiming === id ? 'Confirming…' : gift.pending ? 'Check claim' : 'Claim on Sui') + icon('drop', 16) + '</button>'
        : '<p class="practice-mark">Saved in this browser</p>'}
    </div></article>`;
}

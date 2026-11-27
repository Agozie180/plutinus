import '@fontsource-variable/nunito';
import '@fontsource-variable/dm-sans';
import './style.css';
import './frostfall.css';
import { chapterCount, isAddress, load, mergeSave, practice, saveKey, startSession, type Gift, type Session } from './campaign.ts';
import { chapters, guides, isLesson, isTier, makePuzzle, playAction, replay, type Action, type Lesson, type Tier } from './puzzles.ts';
import { cabin, collection } from './scene.ts';
import { workshop, type WorkshopView } from './workshop.ts';
import { cue } from './sound.ts';
import { installGestures } from './gestures.ts';
import { icon } from './icons.ts';
import { deployment } from './deployment.ts';

const header = document.querySelector<HTMLElement>('#header')!;
const main = document.querySelector<HTMLElement>('#main')!;
const footer = document.querySelector<HTMLElement>('#footer')!;
const story = document.querySelector<HTMLDialogElement>('#game-dialog')!;
const walletDialog = document.querySelector<HTMLDialogElement>('#wallet-dialog')!;
const announcer = document.querySelector<HTMLElement>('#announcer')!;
const online = isAddress(deployment.packageId) && isAddress(deployment.registry);
const blankView = (): WorkshopView => ({ selected: '', message: '', error: false, checkedTag: '' });

let campaign = load();
let previous = campaign.room;
let active: Session | undefined;
let view = blankView();
let route = location.hash === '#gifts' ? 'gifts' : 'cabin';
let waiting = false;
let roomError = '';
let wallet: typeof import('./wallet-v2.ts') | undefined;
let walletImport: Promise<typeof import('./wallet-v2.ts')> | undefined;
let walletBusy = false;
let walletMessage = '';
let claiming = '';
let moveFrame = 0;

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}
function announce(text: string) { announcer.textContent = text; }
function save() { if (!mergeSave(campaign)) announce('This browser could not save your game.'); }
function account() { return wallet?.kit.stores.$connection.get().account?.address; }
function shortAddress(value: string) { return value.slice(0, 6) + '…' + value.slice(-4); }

function renderHeader() {
  const address = account();
  header.innerHTML = `<div class="shell topbar">
    <a class="brand" href="#cabin" data-go="cabin"><span class="brand-mark">${icon('snow', 24)}</span>plutinus<span class="brand-period">.</span></a>
    <nav class="nav" aria-label="Game"><a href="#cabin" data-go="cabin" ${route === 'cabin' ? 'aria-current="page"' : ''}>${icon('home', 18)}<span>Cabin</span></a>
      <a href="#gifts" data-go="gifts" ${route === 'gifts' ? 'aria-current="page"' : ''}>${icon('gift', 18)}<span>Gift Room</span></a></nav>
    <div class="top-controls">
      <button type="button" class="sound-button" data-sound aria-label="Sound" aria-pressed="${campaign.sound}" title="${campaign.sound ? 'Mute sound' : 'Enable sound'}">${icon(campaign.sound ? 'sound' : 'mute', 17)}</button>
      <button type="button" class="wallet-button" data-wallet>${address ? '<span class="connected-dot"></span>' : icon('wallet', 18)}
        <span>${address ? escapeHtml(shortAddress(address)) : 'Connect Wallet'}</span></button>
    </div></div>`;
}

function render() {
  if (route === 'gifts') {
    main.innerHTML = collection(campaign, claiming, online);
    return;
  }
  if (active) {
    const { lesson, tier, seed } = active.ticket;
    const puzzle = makePuzzle(lesson, tier, seed);
    const state = replay(puzzle, active.actions);
    if (state) {
      main.innerHTML = workshop(active.ticket, puzzle, state, view);
      return;
    }
    active = undefined;
  }
  main.innerHTML = cabin(campaign, previous, waiting, escapeHtml(roomError));
  const map = main.querySelector<HTMLElement>('.map-board');
  if (map) {
    cancelAnimationFrame(moveFrame);
    moveFrame = requestAnimationFrame(() => requestAnimationFrame(() => {
      map.dataset.previousRoom = String(campaign.room);
    }));
  }
  previous = campaign.room;
}

function focusHeading() { main.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true }); }
function go(next: string, updateHash = true) {
  if (next !== 'gifts' && next !== 'cabin') return;
  active = undefined;
  view = blankView();
  roomError = '';
  route = next;
  if (updateHash && location.hash !== '#' + next) history.pushState(null, '', '#' + next);
  if (story.open) story.close();
  renderHeader();
  render();
  focusHeading();
  window.scrollTo(0, 0);
}

function travel(room: Lesson) {
  if (room === campaign.room || waiting) return;
  previous = campaign.room;
  campaign.room = room;
  roomError = '';
  cue(campaign.sound, 'move');
  save();
  render();
  main.querySelector<HTMLElement>('[data-room="' + room + '"]')?.focus({ preventScroll: true });
}

function chooseTier(tier: Tier) {
  if (waiting || tier === 1 && chapterCount(campaign, 0) < 4) return;
  campaign.tier = tier;
  cue(campaign.sound, 'move');
  save();
  go('cabin');
}

async function begin(lesson: Lesson, offline = false) {
  if (waiting || active) return;
  roomError = '';
  const tier = campaign.tier;
  previous = campaign.room;
  campaign.room = lesson;
  const draft = campaign.drafts.find(({ ticket }) => ticket.lesson === lesson && ticket.tier === tier);
  waiting = true;
  render();
  try {
    const session = draft ?? (offline ? { ticket: practice(lesson, tier), actions: [] } : await startSession(lesson, tier));
    if (route !== 'cabin' || tier !== campaign.tier) return;
    if (!draft) campaign.drafts.push(session);
    active = session;
    view = blankView();
    save();
  } catch {
    if (route === 'cabin') roomError = 'The cabin service could not open this chore. Try again or play offline practice.';
  } finally {
    waiting = false;
    render();
    if (active) {
      focusHeading();
      window.scrollTo(0, 0);
    }
  }
}

function reward(gift: Gift, chapterDone: boolean) {
  const { lesson, tier } = gift.ticket;
  const guide = guides[lesson - 1];
  const [title, image] = guide.gifts[tier];
  story.innerHTML = `<div class="reward tone-${guide.tone}">
    <button class="close-dialog" data-close-story type="button" aria-label="Close gift">${icon('close')}</button>
    <div class="reward-art special-${tier}"><span class="gift-glow" aria-hidden="true">${icon('sparkle', 42)}</span><img src="/art/${image}${tier ? '-supper' : ''}.webp" width="300" height="228" alt=""></div>
    <div class="dialog-body"><div class="reward-label">${icon('sparkle', 17)} ${guide.room.toUpperCase()} READY</div>
      <h2 id="dialog-title" tabindex="-1">${title}</h2><p>A keepsake from ${guide.person}</p>
      <blockquote>${guide.giftNote[tier]}</blockquote>
      <p class="reward-lesson">${guide.lesson}</p>
      <div class="reward-actions">
        ${chapterDone ? '<button class="button dark" type="button" data-ending>Watch chapter ending ' + icon('arrow', 16) + '</button>' : '<button class="button dark" type="button" data-close-story>Back to cabin ' + icon('arrow', 17) + '</button>'}
        ${lesson === 1 ? '<button type="button" class="text-link" data-reward-equip="' + gift.ticket.id + '">Wear scarf</button>' : '<a href="#gifts" data-go="gifts" class="text-link">Gift Room ' + icon('gift', 16) + '</a>'}
      </div></div></div>`;
  story.showModal();
  story.querySelector<HTMLElement>('h2')?.focus();
}

function ending() {
  if (chapterCount(campaign, campaign.tier) < 4) return;
  const tier = campaign.tier;
  story.innerHTML = `<div class="ending">
    <button class="close-dialog" data-close-story type="button" aria-label="Close ending">${icon('close')}</button>
    <div class="ending-scene" aria-hidden="true"><img src="/art/ending.webp" alt="" width="720" height="380"></div>
    <div class="dialog-body"><div class="reward-label">${icon('star', 17)} ${tier ? 'STORY COMPLETE' : 'CHAPTER COMPLETE'}</div>
      <h2 id="dialog-title" tabindex="-1">${chapters[tier].finish}</h2>
      <p>${tier ? 'Everyone settles in around the table. Lofi saves you the first slice of pie.' : 'As the snow comes down, Lofi brings everyone in to warm up. Tomorrow, the family is coming for supper.'}</p>
      <div class="reward-actions">${tier ? '<a class="button dark" href="#gifts" data-go="gifts">See your keepsakes ' + icon('gift', 18) + '</a>'
        : '<button class="button dark" type="button" data-tier="1">Play Family Supper ' + icon('arrow', 18) + '</button>'}
        <button class="text-link" type="button" data-close-story>Back to cabin</button></div>
    </div></div>`;
  if (!story.open) story.showModal();
  story.querySelector<HTMLElement>('h2')?.focus();
  cue(campaign.sound, 'finish');
}

function perform(action: Action, source?: HTMLElement, movePointer = false) {
  if (!active) return;
  const { lesson, tier, seed, id } = active.ticket;
  const puzzle = makePuzzle(lesson, tier, seed);
  const state = replay(puzzle, active.actions);
  if (!state) return;
  const result = playAction(puzzle, state, action);
  view.message = result.message;
  view.error = !result.ok;
  if (!result.ok) {
    const feedback = main.querySelector<HTMLElement>('#work-feedback');
    if (feedback) {
      feedback.textContent = result.message;
      feedback.classList.add('wrong');
    }
    cue(campaign.sound, 'wrong');
    return;
  }
  active.actions.push(action);
  if (result.state.complete) {
    const wasComplete = chapterCount(campaign, tier) === 4;
    const gift = active;
    campaign.gifts.push(gift);
    campaign.drafts = campaign.drafts.filter(({ ticket }) => ticket.id !== id);
    active = undefined;
    view = blankView();
    save();
    render();
    cue(campaign.sound, 'finish');
    reward(gift, !wasComplete && chapterCount(campaign, tier) === 4);
    return;
  }
  if (lesson === 1 || lesson === 3) {
    view.selected = '';
    view.checkedTag = '';
  } else if (lesson === 2 && result.state.plates[action.item].stage === 'clean' ||
             lesson === 4 && result.state.plants[action.item].done) {
    view.selected = '';
  }
  save();
  render();
  cue(campaign.sound, 'success');
  if (!movePointer && source) {
    const next = lesson === 1 || lesson === 3 || !view.selected && (action.target === 'rack' || action.verb === 'skip' || action.verb === 'drain')
      ? main.querySelector<HTMLElement>('[data-piece][aria-pressed="true"], [data-piece]')
      : main.querySelector<HTMLElement>('[data-verb]');
    next?.focus({ preventScroll: true });
  }
}

function loadWallet() {
  walletImport ??= import('./wallet-v2.ts').then((module) => {
    wallet = module;
    module.kit.stores.$connection.listen(() => { renderHeader(); if (walletDialog.open) renderWallet(); });
    module.kit.stores.$wallets.listen(() => { if (walletDialog.open) renderWallet(); });
    renderHeader();
    return module;
  }).catch((error) => { walletImport = undefined; throw error; });
  return walletImport;
}

function renderWallet() {
  const address = account();
  const choices = wallet?.kit.stores.$wallets.get() ?? [];
  walletDialog.innerHTML = `<div class="wallet-panel"><button class="close-dialog" type="button" data-close-wallet aria-label="Close wallet">${icon('close')}</button>
    <span class="heading-icon">${icon('wallet', 24)}</span><h2 id="wallet-title">${address ? 'Your wallet' : 'Connect a Sui wallet'}</h2>
    <p>Connect a Sui Testnet wallet to claim gifts. You can play the whole story as a guest.</p>
    ${address ? '<p class="wallet-address"><span class="connected-dot"></span>' + escapeHtml(shortAddress(address)) + ' · Testnet</p><button type="button" class="button dark" data-disconnect>Disconnect</button>'
      : choices.length ? '<div class="wallet-options">' + choices.map(({ name }, i) => '<button class="choice" type="button" data-connect="' + i + '"' + (walletBusy ? ' disabled' : '') + '>' + escapeHtml(name) + icon('chevron', 16) + '</button>').join('') + '</div>'
        : wallet ? '<p class="notice">Install a Sui Wallet Standard extension, then open Plutinus in that browser.</p>' : '<p class="notice">Looking for wallets…</p>'}
    ${walletMessage ? '<p class="notice" role="status">' + escapeHtml(walletMessage) + '</p>' : ''}
    <a class="text-link" href="https://faucet.sui.io/" target="_blank" rel="noopener">Get test SUI ${icon('external', 15)}</a></div>`;
}

async function openWallet() {
  walletMessage = '';
  renderWallet();
  if (!walletDialog.open) walletDialog.showModal();
  try { await loadWallet(); } catch { walletMessage = 'Wallet tools could not load. Try again.'; }
  if (walletDialog.open) renderWallet();
}

function claimStatus(message: string) {
  const status = main.querySelector<HTMLElement>('#claim-status');
  if (status) { status.hidden = false; status.textContent = message; }
  else announce(message);
}

async function connect(index: number) {
  const choice = wallet?.kit.stores.$wallets.get()[index];
  if (!wallet || !choice || walletBusy) return;
  walletBusy = true;
  renderWallet();
  try {
    await wallet.kit.connectWallet({ wallet: choice });
    walletDialog.close();
    claimStatus('Wallet connected. Select a gift to claim.');
  } catch {
    walletMessage = 'The wallet did not connect. Open it and try again.';
  } finally {
    walletBusy = false;
    if (walletDialog.open) renderWallet();
  }
}

async function claim(id: string) {
  const gift = campaign.gifts.find(({ ticket }) => ticket.id === id);
  if (!gift?.ticket.token || gift.mark || claiming || !online) return;
  if (!account() || !wallet) { await openWallet(); return; }
  claiming = id;
  render();
  claimStatus('Review the Sui Testnet transaction in your wallet.');
  let message = '';
  try {
    gift.mark = await wallet.claimGift(gift, (pending) => { gift.pending = pending; save(); });
    gift.pending = undefined;
    save();
    message = 'Gift claimed on Sui Testnet.';
  } catch (error) {
    const detail = error instanceof Error ? error.message : '';
    message = /gas|balance/i.test(detail) ? 'The claim needs test SUI for gas. Use the faucet link and try again.'
      : /permit|different wallet|confirming|Reconnect|offline|finish the chore/i.test(detail) ? detail
      : 'The claim did not finish. Check your wallet and try again.';
  } finally {
    claiming = '';
    if (route === 'gifts') render();
    claimStatus(message);
  }
}

document.addEventListener('click', (event) => {
  const target = (event.target as Element).closest<HTMLElement>('button, a');
  if (!target) return;
  const data = target.dataset;
  if (data.action === 'skip') { event.preventDefault(); main.focus(); }
  else if (data.go) { if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return; event.preventDefault(); go(data.go); }
  else if (data.room && isLesson(Number(data.room))) travel(Number(data.room) as Lesson);
  else if (data.tier !== undefined && isTier(Number(data.tier))) chooseTier(Number(data.tier) as Tier);
  else if (data.begin && isLesson(Number(data.begin))) void begin(Number(data.begin) as Lesson);
  else if (data.practice && isLesson(Number(data.practice))) void begin(Number(data.practice) as Lesson, true);
  else if (data.piece) {
    view.selected = data.piece;
    view.checkedTag = '';
    view.error = false;
    view.message = '';
    render();
    main.querySelector<HTMLElement>('[data-piece="' + data.piece + '"]')?.focus({ preventScroll: true });
  } else if (data.care) {
    view.checkedTag = view.checkedTag === data.care ? '' : data.care;
    render();
    main.querySelector<HTMLElement>('[data-care]')?.focus({ preventScroll: true });
  } else if (data.drop) perform({ verb: 'place', item: view.selected, target: data.drop }, target);
  else if (data.verb && data.item) perform({ verb: data.verb as Action['verb'], item: data.item, target: data.target || undefined }, target);
  else if (data.ending !== undefined) ending();
  else if (data.closeStory !== undefined) story.close();
  else if (data.sound !== undefined) {
    campaign.sound = !campaign.sound; save(); cue(campaign.sound, 'move'); renderHeader();
    header.querySelector<HTMLElement>('[data-sound]')?.focus();
  } else if (data.equip) {
    campaign.equipped = campaign.equipped === data.equip ? undefined : data.equip;
    cue(campaign.sound, 'move'); save(); render(); announce(campaign.equipped ? 'Scarf equipped.' : 'Scarf removed.');
  } else if (data.rewardEquip) {
    campaign.equipped = data.rewardEquip;
    save();
    render();
    target.textContent = 'Scarf equipped';
    target.setAttribute('disabled', '');
    announce('Scarf equipped.');
    cue(campaign.sound, 'success');
  } else if (data.wallet !== undefined) void openWallet();
  else if (data.closeWallet !== undefined) walletDialog.close();
  else if (data.claim) void claim(data.claim);
  else if (data.connect !== undefined) void connect(Number(data.connect));
  else if (data.disconnect !== undefined) void wallet?.kit.disconnectWallet().then(() => walletDialog.close()).catch(() => {
    walletMessage = 'The wallet could not disconnect.'; renderWallet();
  });
});

main.addEventListener('dragstart', (event) => {
  const item = (event.target as Element).closest<HTMLElement>('[data-piece][draggable="true"]')?.dataset.piece;
  if (item && event.dataTransfer) {
    event.dataTransfer.setData('text/plain', item);
    event.dataTransfer.effectAllowed = 'move';
  }
});
main.addEventListener('dragover', (event) => {
  if ((event.target as Element).closest('[data-drop]:not(:disabled)')) event.preventDefault();
});
main.addEventListener('drop', (event) => {
  const target = (event.target as Element).closest<HTMLElement>('[data-drop]:not(:disabled)')?.dataset.drop;
  if (target && event.dataTransfer) { event.preventDefault(); perform({ verb: 'place', item: event.dataTransfer.getData('text/plain'), target }); }
});
installGestures(
  main,
  (item, target) => perform({ verb: 'place', item, target }),
  (item, target) => perform({ verb: 'scrub', item, target }, undefined, true),
);

document.addEventListener('keydown', (event) => {
  if (route !== 'cabin' || active || story.open || walletDialog.open || event.altKey || event.ctrlKey || event.metaKey) return;
  const index = campaign.room - 1;
  const key = event.key;
  if (key.toLowerCase() === 'e' && !event.repeat) {
    event.preventDefault();
    void begin(campaign.room);
    return;
  }
  const next = key === 'ArrowLeft' && index % 2 ? index - 1 : key === 'ArrowRight' && !(index % 2) ? index + 1
    : key === 'ArrowUp' && index > 1 ? index - 2 : key === 'ArrowDown' && index < 2 ? index + 2 : index;
  if (next !== index && isLesson(next + 1)) { event.preventDefault(); travel((next + 1) as Lesson); }
});
window.addEventListener('popstate', () => go(location.hash === '#gifts' ? 'gifts' : 'cabin', false));
window.addEventListener('hashchange', () => go(location.hash === '#gifts' ? 'gifts' : 'cabin', false));
window.addEventListener('storage', (event) => {
  if (event.key !== saveKey || active || claiming) return;
  campaign = load(); previous = campaign.room; renderHeader(); render();
});
story.addEventListener('close', () => main.querySelector<HTMLElement>('[data-begin]')?.focus({ preventScroll: true }));
walletDialog.addEventListener('close', () => { if (document.activeElement === document.body) header.querySelector<HTMLElement>('[data-wallet]')?.focus(); });
footer.innerHTML = '<span class="footer-brand">' + icon('snow', 17) + ' Plutinus</span><span>Frostfall Cabin · Sui Testnet</span>';
renderHeader();
render();
try { if (localStorage.getItem('plutinus-wallet')) void loadWallet().catch(() => {}); } catch { /* Guest play remains available. */ }

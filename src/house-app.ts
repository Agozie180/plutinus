import '@fontsource-variable/dm-sans';
import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource/instrument-serif/latin-400-italic.css';
import './house.css';
import { chapterCount, isAddress, load, mergeSave, practice, startSession, type Gift, type Session } from './campaign.ts';
import { guides, isLesson, makePuzzle, playAction, replay, type Lesson, type Tier } from './puzzles.ts';
import { icon } from './icons.ts';
import { deployment } from './deployment.ts';
import { cue } from './sound.ts';
import { HouseExperience } from './home/experience.ts';
import { stations } from './home/house.ts';
import type { Interaction, StationView } from './home/workroom.ts';

const main=document.querySelector<HTMLElement>('#main')!;
const dialog=document.querySelector<HTMLDialogElement>('#game-dialog')!;
const live=document.querySelector<HTMLElement>('#announcer')!;
const names=['Mom','Dad','Grandma','Grandpa'] as const;
const notes=[
  ['“Could you sort the clean-wash pile? Start by looking at the tags.”','“This load has silk and wool. Set them aside for a gentler wash.”'],
  ['“There are a couple of breakfast plates still in the sink.”','“Three plates this time. Let the clean ones dry on the rack.”'],
  ['“Two of us are eating here tonight. Give each of us a complete place setting.”','“Another guest is coming. Set three places this time.”'],
  ['“Feel the soil in each pot first. A plant that’s still damp can wait.”','“Today the bigger pots need a little more. Stop when water reaches the saucer.”'],
] as const;
const giftDialogue=[
  'I put the scarf from Lofi’s parcel aside for you.',
  'Your own mug. I’ll make you a hot chocolate later.',
  'I saved you the first slice.',
  'You can keep this one by your bedroom window.',
];
const chapters=['Before Dinner','Sunday Dinner'] as const;

main.innerHTML=`
  <canvas id="house-view" tabindex="0" aria-label="Walkable 3D family house"></canvas>
  <div class="vignette" aria-hidden="true"></div>
  <div id="pins" class="pins" aria-label="Objects you can use"></div>
  <span class="reticle" aria-hidden="true"></span>
  <div class="interface">
    <header class="hud-top">
      <div class="wordmark"><span class="home-icon">${icon('home',19)}</span><svg class="supper-mark" aria-hidden="true" viewBox="0 0 56 40" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3 30h50l-6 5H9zM8 30a20 15 0 0 1 40 0M25 15a3 3 0 1 1 6 0M14 26q2-4 7-6"/>
        <path d="M16 12c-4-4 3-5 0-9m24 9c4-4-3-5 0-9M28 6V2"/>
      </svg><span>Plutinus</span></div>
      <div class="hud-tools">
        <button class="hud-button camera-lock" type="button" data-lock aria-label="Lock mouse to look">Look mode</button>
        <button class="hud-button sound-control" type="button" data-sound aria-label="Sound" aria-pressed="false">${icon('mute',18)}</button>
        <button class="hud-button" type="button" data-journal>${icon('star',16)} Notebook <span id="hud-count">0/4</span></button>
      </div>
    </header>
    <section class="entry" id="intro" aria-labelledby="intro-title">
      <div class="entry-inner">
        <h1 id="intro-title">Before <em>Dinner</em></h1>
        <p class="entry-lead">Help Eli finish four chores while there’s still light in the kitchen.</p>
        <button class="action-primary" type="button" data-start>Enter the house ${icon('arrow',21)}</button>
        <p class="intro-inputs"><span class="intro-keyboard">WASD or click to move.</span><span class="intro-touch">Tap the floor to move.</span> Drag to look.</p>
      </div>
    </section>
    <aside class="notebook" id="journal" aria-label="Household notebook" hidden></aside>
    <section class="work-hud" id="work" aria-live="polite" hidden></section>
    <section class="family-conversation" id="conversation" aria-labelledby="conversation-heading" hidden></section>
    <div class="floor-tip" id="floor-tip" hidden></div>
    <div class="touch-walk" id="touch-walk" aria-label="Walk controls" hidden>
      <button type="button" data-move="w" aria-label="Walk forward">↑</button>
      <button type="button" data-move="a" aria-label="Walk left">←</button>
      <button type="button" data-move="s" aria-label="Walk back">↓</button>
      <button type="button" data-move="d" aria-label="Walk right">→</button>
    </div>
    <p id="object-prompt" class="object-prompt" aria-hidden="true"></p>
  </div>`;

const local=load();
const canvas=main.querySelector<HTMLCanvasElement>('canvas')!;
const pins=main.querySelector<HTMLElement>('#pins')!;
const intro=main.querySelector<HTMLElement>('#intro')!;
const journal=main.querySelector<HTMLElement>('#journal')!;
const work=main.querySelector<HTMLElement>('#work')!;
const conversation=main.querySelector<HTMLElement>('#conversation')!;
const floorTip=main.querySelector<HTMLElement>('#floor-tip')!;
const walkPad=main.querySelector<HTMLElement>('#touch-walk')!;
const prompt=main.querySelector<HTMLElement>('#object-prompt')!;
const ready=main.querySelector<HTMLElement>('#hud-count')!;
const unlocked=() => chapterCount(local,0)===4;
const mintReady=isAddress(deployment.packageId)&&isAddress(deployment.registry);
const shallow:StationView={selected:''};
let view:StationView={...shallow};
let active:Session|undefined;
let started=false, loading=false, gifted='', hint='', bad=false;
let ticketProblem:Lesson|undefined;
let floorTimer=0, claiming='';
let experience:HouseExperience|undefined;
let wallet:typeof import('./wallet-v2.ts')|undefined;
let walletLoading:Promise<typeof import('./wallet-v2.ts')>|undefined;
let sheet:'postcard'|'gifts'|'wallet'|'ending'|undefined;
let talking:Lesson|undefined;
let finishing=false;
const points=new Map<string,HTMLButtonElement>();

function safe(value:string) {
  return value.replace(/[&<>"']/g,(char)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]!);
}
function announce(text:string) { live.textContent=text; }
function save() { if(!mergeSave(local)) announce('Your progress could not be saved in this browser.'); }
function complete(lesson:Lesson) { return local.gifts.some((gift)=>!gift.old&&gift.ticket.lesson===lesson&&gift.ticket.tier===local.tier); }
function doneSet() { return new Set(stations.filter(({id})=>complete(id)).map(({id})=>id)); }

function flash(text:string,persistent=false) {
  floorTip.textContent=text;
  floorTip.hidden=!text;
  clearTimeout(floorTimer);
  if(text&&!persistent) floorTimer=window.setTimeout(()=>{ floorTip.hidden=true; },3500);
  if(text) announce(text);
}

function roomButtons() {
  return stations.map(({id,adult,room,task})=>{
    const done=complete(id);
    const saved=local.drafts.some(({ticket})=>ticket.lesson===id&&ticket.tier===local.tier);
    return `<button type="button" class="room-row" data-walk="${id}">
      <span class="room-index" aria-hidden="true">${done?icon('check',15):'0'+id}</span>
      <span class="room-copy"><strong>${room}</strong><small>${adult} · ${saved?'Resume chore':task}</small></span>${icon('chevron',15)}
    </button>`;
  }).join('');
}

function refresh() {
  const count=chapterCount(local,local.tier);
  ready.textContent=count+'/4';
  experience?.setReady(doneSet());
  if(!journal.hidden) journal.innerHTML=`
    <header><div><p class="tiny-label">ELI’S NOTEBOOK</p><h2>${chapters[local.tier]}</h2></div><button class="round-button" type="button" data-journal aria-label="Close notebook">${icon('close',19)}</button></header>
    <p class="notebook-lead">${count===4?'Everyone’s ready to sit down.':'Four things to do before we sit down.'}</p>
    <div class="room-rows">${roomButtons()}</div>
    <div class="notebook-actions">
      <button type="button" class="light-button" data-gifts>${icon('gift',16)} Family gifts</button>
      ${count===4?'<button type="button" class="light-button" data-ending>Finish the day</button>':''}
      ${unlocked()?'<button type="button" class="light-button" data-next="'+(local.tier?0:1)+'">'+(local.tier?'Revisit first day':'Start Sunday Dinner')+'</button>':''}
    </div>`;
  const button=main.querySelector<HTMLButtonElement>('[data-sound]')!;
  button.setAttribute('aria-pressed',String(local.sound));
  button.innerHTML=icon(local.sound?'sound':'mute',18);
  walkPad.hidden=!started||!!active||!conversation.hidden;
  document.body.classList.toggle('doing-chore',!!active);
}

function drawPoints(list:Parameters<ConstructorParameters<typeof HouseExperience>[1]['frame']>[0], hover:string) {
  const current=new Set(list.map(({key})=>key));
  for(const [id,button] of points) if(!current.has(id)) { button.remove(); points.delete(id); }
  for(const target of list) {
    let button=points.get(target.key);
    if(!button) {
      button=document.createElement('button');
      button.type='button';
      button.dataset.point=target.key;
      button.className='point';
      button.append(document.createElement('i'),document.createElement('span'));
      if(target.key.startsWith('room-')||target.key==='lofi-postcard') button.classList.add('room-point');
      if(/^(basket-|soil$|faucet$|compost$|can$|rack$|saucer$|care-label$)/.test(target.key)) button.classList.add('action-point');
      if(target.key.startsWith('scrub-')) button.classList.add('scrub-point');
      pins.append(button);
      points.set(target.key,button);
    }
    if(button.getAttribute('aria-label')!==target.label) {
      button.setAttribute('aria-label',target.label);
      button.lastElementChild!.textContent=target.label;
    }
    button.style.left=(target.x*100).toFixed(2)+'%';
    button.style.top=(target.y*100).toFixed(2)+'%';
    button.classList.toggle('aimed',target.active);
  }
  if(prompt.textContent!==hover) prompt.textContent=hover;
}

function start() {
  if(!experience||started) return;
  started=true;
  intro.hidden=true;
  experience.start();
  document.body.classList.add('inside-house');
  const next=stations.find(({id})=>!complete(id));
  flash(next?'Walk up to a family member or pick a room in the notebook.':'The house is ready. Visit your family to revisit a chore.');
  canvas.focus();
  refresh();
}

function stage() {
  if(!active||!experience) return;
  const puzzle=makePuzzle(active.ticket.lesson,active.ticket.tier,active.ticket.seed);
  const state=replay(puzzle,active.actions);
  if(!state) { leave(); return; }
  experience.update(puzzle,state,view);
  const info=stations[active.ticket.lesson-1];
  const cleared=Object.keys(state.placements).length+
    Object.values(state.plates).filter(({stage})=>stage==='clean').length+
    Object.values(state.plants).filter(({done})=>done).length;
  const total=puzzle.lesson===4?puzzle.plants.length:puzzle.lesson===2?puzzle.plates.length:puzzle.items.length;
  const selectedPlate=puzzle.lesson===2?(state.plates[view.selected]?.stage==='clean'?undefined:state.plates[view.selected])
    ?? Object.values(state.plates).find(({stage})=>stage!=='clean'):undefined;
  const task=cleared===total?'Chore finished':puzzle.lesson===1?view.selected?'Choose a basket':'Pick up a garment'
    : puzzle.lesson===2?{scrape:'Scrape into the compost pail',scrub:'Swipe or tap the spots',rinse:'Rinse at the faucet',rack:'Use the drying rack',clean:'Dishes are clean'}[selectedPlate?.stage??'clean']
    : puzzle.lesson===3?view.selected?'Choose a place setting':'Pick up a piece of tableware'
    : !view.selected?'Choose a plant':!state.plants[view.selected]?.checked?'Feel the soil':'Use the can or tend the saucer';
  const progress=cleared/total*100;
  work.hidden=false;
  work.innerHTML=`
    <div class="work-heading">
      <div><p class="tiny-label">${safe(info.room)} · ${names[info.id-1]}</p><h1>${info.task}</h1></div>
      <button type="button" class="leave-button" data-leave>Save & leave ${icon('close',15)}</button>
    </div>
    <div class="work-bottom">
      <div class="work-status ${bad?'mistake':''}">
        <div class="work-readout"><strong>${safe(task)}</strong><span>${cleared} / ${total}</span></div>
        <div class="work-progress" aria-hidden="true"><i style="width:${progress}%"></i></div>
        ${hint?'<p>'+safe(hint)+'</p>':''}
      </div>
    </div>`;
  refresh();
}

function talk(lesson:Lesson) {
  if(!experience||loading||active) return;
  talking=lesson;
  journal.hidden=true;
  floorTip.hidden=true;
  experience.meet(lesson,notes[lesson-1][local.tier]);
  const saved=local.drafts.some(({ticket})=>ticket.lesson===lesson&&ticket.tier===local.tier);
  conversation.hidden=false;
  conversation.innerHTML=`<div><p class="tiny-label">${names[lesson-1]} · ${stations[lesson-1].room}</p>
    <h2 id="conversation-heading" tabindex="-1">${stations[lesson-1].task}</h2>
    <p>${notes[lesson-1][local.tier]}</p></div>
    <div class="conversation-actions"><button class="action-primary" type="button" data-accept="${lesson}">${saved?'Resume chore':'I’ll help'} ${icon('arrow',17)}</button>
    <button class="light-button" type="button" data-end-conversation>Later</button></div>`;
  conversation.querySelector<HTMLElement>('h2')?.focus({preventScroll:true});
  refresh();
}

function closeConversation() {
  if(conversation.hidden) return;
  talking=undefined;
  conversation.hidden=true;
  experience?.close();
  refresh();
  canvas.focus({preventScroll:true});
}

async function begin(lesson:Lesson,offline=false) {
  if(!experience||loading||active) return;
  loading=true;
  talking=undefined;
  conversation.hidden=true;
  ticketProblem=undefined;
  journal.hidden=true;
  flash('Getting the '+stations[lesson-1].room.toLowerCase()+' ready…',true);
  try {
    const session=local.drafts.find(({ticket})=>ticket.lesson===lesson&&ticket.tier===local.tier)
      ?? (offline?{ticket:practice(lesson,local.tier),actions:[]}:await startSession(lesson,local.tier));
    if(!local.drafts.includes(session)) local.drafts.push(session);
    local.room=lesson;
    active=session;
    view={...shallow};
    hint=''; bad=false;
    experience.open(lesson);
    floorTip.hidden=true;
    save();
    stage();
  } catch {
    experience.close();
    ticketProblem=lesson;
    flash('The round could not open. Use the notebook to try again.',true);
    journal.hidden=false;
    refresh();
    journal.insertAdjacentHTML('beforeend','<button class="light-button offline" type="button" data-offline>Play this chore locally</button>');
  } finally {
    loading=false;
  }
}

function leave() {
  experience?.close();
  active=undefined;
  work.hidden=true;
  refresh();
  canvas.focus({preventScroll:true});
}

function use(interaction:Interaction) {
  if(!active||finishing) return;
  const puzzle=makePuzzle(active.ticket.lesson,active.ticket.tier,active.ticket.seed);
  const state=replay(puzzle,active.actions);
  if(!state) return;
  if(interaction.kind==='select') {
    experience?.perform(interaction);
    view={selected:interaction.item};
    bad=false;
    if(puzzle.lesson===1||puzzle.lesson===3) {
      const item=puzzle.items.find(({id})=>id===interaction.item)!;
      hint='Holding '+item.label+'.';
    } else if(puzzle.lesson===4) hint='Check the soil near the base of the plant.';
    else hint='Use the compost pail, faucet, or drying rack as needed.';
    cue(local.sound,'move');
    stage();
    return;
  }
  if(interaction.kind==='inspect') {
    if(puzzle.lesson!==1) return;
    const item=puzzle.items.find(({id})=>id===interaction.item);
    if(item) {
      experience?.perform(interaction);
      hint=item.group==='delicates'?'Care label: hand wash gently.':'Care label: machine wash.';
      bad=false;
      stage();
    }
    return;
  }
  const action=interaction.action;
  const result=playAction(puzzle,state,action);
  hint=result.message;
  bad=!result.ok;
  if(!result.ok) {
    cue(local.sound,'wrong');
    stage();
    return;
  }
  experience?.perform(interaction);
  active.actions.push(action);
  if(result.state.complete) {
    const gift:Gift=active;
    local.gifts.push(gift);
    local.drafts=local.drafts.filter(({ticket})=>ticket.id!==gift.ticket.id);
    save();
    finishing=true;
    view={...shallow};
    stage();
    cue(local.sound,'finish');
    window.setTimeout(()=>{
      finishing=false;
      if(active!==gift) return;
      leave();
      handover(gift);
    },540);
    return;
  }
  if(puzzle.lesson===1||puzzle.lesson===3||puzzle.lesson===2&&action.target==='rack'||
      puzzle.lesson===4&&(action.verb==='skip'||action.verb==='drain')) view={...shallow};
  save();
  cue(local.sound,'success');
  stage();
}

function handover(gift:Gift) {
  const {lesson,tier}=gift.ticket;
  experience?.meet(lesson,giftDialogue[lesson-1],true);
  talking=undefined;
  conversation.hidden=false;
  const dayReady=chapterCount(local,tier)===4;
  conversation.innerHTML=`<div><p class="tiny-label">${names[lesson-1]} · ${stations[lesson-1].room} ready</p>
    <h2 id="conversation-heading" tabindex="-1">${guides[lesson-1].gifts[tier][0]}</h2>
    <p>“${giftDialogue[lesson-1]}”</p></div>
    <div class="conversation-actions"><button class="action-primary" type="button" ${dayReady?'data-ending':'data-end-conversation'}>${dayReady?'Sit down for dinner':'Back to the house'} ${icon('arrow',17)}</button>
    <button class="light-button" type="button" data-gifts>Family gifts</button></div>`;
  conversation.querySelector<HTMLElement>('h2')?.focus({preventScroll:true});
  announce(names[lesson-1]+' gives Eli a '+guides[lesson-1].gifts[tier][0]+'.');
  refresh();
}

function header(title:string,tag='PLUTINUS') {
  return `<div class="sheet-top"><span class="tiny-label">${tag}</span><button class="round-button" type="button" data-dismiss aria-label="Close">${icon('close',20)}</button></div><h2 id="dialog-title" tabindex="-1">${title}</h2>`;
}
function account() { return wallet?.kit.stores.$connection.get().account?.address; }
function show(panel:NonNullable<typeof sheet>) {
  sheet=panel;
  if(panel==='postcard') dialog.innerHTML=`<section class="sheet postcard">${header('A note from Lofi','THE FRIDGE POSTCARD')}
    <p>“Eli, thanks for letting me drop by. I left a parcel for you with your mom. Good luck getting the house ready for dinner.”</p>
    <p class="signed">— Lofi</p><button class="action-primary" type="button" data-dismiss>Put the postcard back</button></section>`;
  else if(panel==='ending') dialog.innerHTML=`<section class="sheet">${header('Dinner’s ready',chapters[local.tier].toUpperCase())}
    <p>${local.tier?'There’s a clean plate and a place for everyone. The family pulls up their chairs.':'Mom calls everyone to the table. The chores you finished made time for the family to eat together.'}</p>
    <div class="sheet-buttons"><button class="action-primary" type="button" ${local.tier?'data-dismiss':'data-next="1"'}>${local.tier?'Back to the house':'Play Sunday Dinner'} ${icon('arrow',17)}</button>
    <button class="light-button" type="button" data-gifts>Family gifts</button></div></section>`;
  else if(panel==='gifts') {
    const gifts=[...local.gifts].reverse();
    dialog.innerHTML=`<section class="sheet gift-sheet">${header('Family gifts','YOUR KEEPSAKES')}
      <p>${gifts.length?'You earned these by helping your family.':'Finish a chore to bring home your first keepsake.'}</p>
      ${gifted?'<p role="status" class="claim-message">'+safe(gifted)+'</p>':''}
      <div class="gift-list">${gifts.map((gift)=>{
        const {lesson,tier,id,token}=gift.ticket;
        return `<article><strong>${guides[lesson-1].gifts[tier][0]}</strong><small>${names[lesson-1]} · ${chapters[tier]}</small>
          ${gift.mark?'<a class="light-button" href="https://testnet.suivision.xyz/object/'+gift.mark.objectId+'" target="_blank" rel="noopener">View on Sui</a>'
            :token&&mintReady?'<button type="button" class="light-button" data-claim="'+id+'" '+(claiming?'disabled':'')+'>'+(claiming===id?'Confirming…':'Claim on Testnet')+'</button>':'<small>Saved here</small>'}
        </article>`;
      }).join('')}</div>
      <button class="light-button" type="button" data-wallet>${icon('wallet',17)} ${account()?'Wallet settings':'Connect wallet'}</button></section>`;
  } else if(panel==='wallet') {
    const address=account();
    const choices=wallet?.kit.stores.$wallets.get()??[];
    dialog.innerHTML=`<section class="sheet">${header('Sui Testnet wallet','FAMILY GIFTS')}
      <p>${address?'Connected as '+safe(address.slice(0,8)+'…'+address.slice(-4))+'.':'Connect a Wallet Standard wallet with test SUI to claim a keepsake.'}</p>
      <div class="wallet-list">${address?'<button class="light-button" type="button" data-disconnect>Disconnect</button>'
        :choices.length?choices.map(({name},i)=>'<button class="light-button" type="button" data-connect="'+i+'">'+safe(name)+'</button>').join('')
        :wallet?'<p>A compatible Sui Wallet Standard extension is needed.</p>':'<p>Looking for wallets…</p>'}</div>
      ${gifted?'<p role="status" class="claim-message">'+safe(gifted)+'</p>':''}
      <div class="sheet-buttons"><button class="light-button" type="button" data-gifts>Back to gifts</button><a class="light-button" href="https://faucet.sui.io/" target="_blank" rel="noopener">Test SUI faucet</a></div></section>`;
  }
  experience?.pause(true);
  if(!dialog.open) { dialog.showModal(); dialog.querySelector<HTMLElement>('h2')?.focus(); }
}

async function openWallet() {
  gifted='';
  show('wallet');
  if(wallet) return;
  try {
    walletLoading??=import('./wallet-v2.ts');
    wallet=await walletLoading;
    wallet.kit.stores.$wallets.listen(()=>{ if(sheet==='wallet') show('wallet'); });
  } catch {
    gifted='Wallet tools could not load.';
    walletLoading=undefined;
  }
  if(sheet==='wallet') show('wallet');
}

async function claim(id:string) {
  const gift=local.gifts.find(({ticket})=>ticket.id===id);
  if(!gift||claiming||gift.mark||!gift.ticket.token) return;
  if(!wallet||!account()) { await openWallet(); return; }
  claiming=id; gifted='Review the transaction in your wallet.'; show('gifts');
  try {
    gift.mark=await wallet.claimGift(gift,(pending)=>{ gift.pending=pending; save(); });
    gift.pending=undefined; save(); gifted='Gift claimed on Sui Testnet.';
  } catch(error) { gifted=error instanceof Error?error.message:'The claim did not finish.'; }
  finally { claiming=''; if(sheet==='gifts') show('gifts'); }
}

try {
  experience=new HouseExperience(canvas,{enter:talk,postcard:()=>show('postcard'),use,frame:drawPoints,toast:flash});
  refresh();
} catch (error) {
  console.error('The house renderer could not start.',error);
  intro.querySelector<HTMLButtonElement>('[data-start]')!.disabled=true;
  intro.querySelector<HTMLElement>('.intro-inputs')!.textContent='The 3D house needs a browser with WebGL enabled.';
}

document.addEventListener('click',(event)=>{
  const button=(event.target as Element).closest<HTMLButtonElement>('button');
  if(!button||button.disabled) return;
  const data=button.dataset;
  if(data.start!==undefined) start();
  else if(data.lock!==undefined) experience?.lookMode();
  else if(data.sound!==undefined) { local.sound=!local.sound; save(); refresh(); cue(local.sound,'move'); }
  else if(data.journal!==undefined) {
    if(!started||finishing) return;
    closeConversation();
    journal.hidden=!journal.hidden;
    refresh();
  } else if(data.walk&&isLesson(Number(data.walk))) {
    journal.hidden=true;
    if(active) leave();
    experience?.go(Number(data.walk) as Lesson,true);
  } else if(data.offline!==undefined&&ticketProblem) void begin(ticketProblem,true);
  else if(data.accept&&isLesson(Number(data.accept))) void begin(Number(data.accept) as Lesson);
  else if(data.endConversation!==undefined) closeConversation();
  else if(data.point) experience?.use(data.point);
  else if(data.leave!==undefined&&!finishing) leave();
  else if(data.dismiss!==undefined) dialog.close();
  else if(data.gifts!==undefined) { closeConversation(); gifted=''; show('gifts'); }
  else if(data.wallet!==undefined) void openWallet();
  else if(data.claim) void claim(data.claim);
  else if(data.connect!==undefined) {
    const choice=wallet?.kit.stores.$wallets.get()[Number(data.connect)];
    if(choice) void wallet?.kit.connectWallet({wallet:choice}).then(()=>{ gifted='Wallet connected.'; show('gifts'); }).catch(()=>{
      gifted='The wallet did not connect.'; show('wallet');
    });
  } else if(data.disconnect!==undefined) void wallet?.kit.disconnectWallet().then(()=>{ if(sheet==='wallet') show('wallet'); });
  else if(data.ending!==undefined) { closeConversation(); show('ending'); }
  else if(data.next!==undefined) {
    const next=Number(data.next) as Tier;
    if(next===1&&!unlocked()) return;
    local.tier=next;
    if(active) leave();
    save();
    if(dialog.open) dialog.close();
    journal.hidden=false;
    refresh();
    flash(next?'Sunday Dinner is underway.':'First day.');
  }
});

document.addEventListener('keydown',(event)=>{
  if(dialog.open||conversation.hidden||event.repeat) return;
  if(event.key==='Escape') closeConversation();
  else if(event.key.toLowerCase()==='e'&&talking) { event.preventDefault(); void begin(talking); }
});

walkPad.addEventListener('pointerdown',(event)=>{
  const target=(event.target as Element).closest<HTMLButtonElement>('[data-move]');
  if(!target?.dataset.move) return;
  event.preventDefault();
  target.setPointerCapture(event.pointerId);
  experience?.press(target.dataset.move,true);
});
for(const type of ['pointerup','pointercancel','lostpointercapture']) walkPad.addEventListener(type,(event)=>{
  const target=(event.target as Element).closest<HTMLButtonElement>('[data-move]');
  if(target?.dataset.move) experience?.press(target.dataset.move,false);
});

dialog.addEventListener('close',()=>{ sheet=undefined; experience?.pause(false); if(started) canvas.focus({preventScroll:true}); });

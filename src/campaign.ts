import { isLesson, isTier, makePuzzle, replay, type Action, type Lesson, type Tier } from './puzzles.ts';

export type Ticket = { id: string; lesson: Lesson; tier: Tier; seed: number; token: string | null };
export type Mark = { address: string; objectId: string; digest?: string };
export type Pending = { address: string; digest: string };
export type Session = { ticket: Ticket; actions: Action[] };
export type Gift = Session & { mark?: Mark; pending?: Pending; old?: boolean };
export type Campaign = { gifts: Gift[]; drafts: Session[]; tier: Tier; room: Lesson; equipped?: string; sound: boolean };

export const saveKey = 'plutinus-frostfall-v2';
export const isAddress = (value: unknown): value is string => typeof value === 'string' && /^0x[\da-f]{64}$/i.test(value);
const isDigest = (value: unknown): value is string => typeof value === 'string' && /^[1-9A-HJ-NP-Za-km-z]{43,44}$/.test(value);

function validTicket(value: unknown): value is Ticket {
  if (!value || typeof value !== 'object') return false;
  const ticket = value as Ticket;
  return typeof ticket.id === 'string' && /^[a-f\d]{32}$/i.test(ticket.id) && isLesson(ticket.lesson) &&
    isTier(ticket.tier) && Number.isInteger(ticket.seed) && ticket.seed >= 0 && ticket.seed < 2 ** 32 &&
    (ticket.token === null || typeof ticket.token === 'string' && ticket.token.length <= 400);
}

function sessionState(entry: Session) {
  if (!entry || !validTicket(entry.ticket)) return null;
  const { lesson, tier, seed } = entry.ticket;
  return replay(makePuzzle(lesson, tier, seed), entry.actions);
}

function markOkay(mark?: Mark) {
  return mark && isAddress(mark.address) && isAddress(mark.objectId) && (mark.digest === undefined || isDigest(mark.digest));
}

export function load() {
  const fresh: Campaign = { gifts: [], drafts: [], tier: 0, room: 1, sound: false };
  try {
    const raw = localStorage.getItem(saveKey);
    if (!raw) {
      const old: unknown = JSON.parse(localStorage.getItem('plutinus-progress-v1') ?? '[]');
      if (Array.isArray(old)) {
        fresh.gifts = old.filter((entry) => entry && isLesson(entry.choreId) && typeof entry.id === 'string' &&
          /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(entry.id)).map((entry) => ({
          ticket: { id: entry.id.replaceAll('-', ''), lesson: entry.choreId, tier: 0, seed: 0, token: null },
          actions: [],
          mark: markOkay(entry.claim) ? entry.claim : undefined,
          old: true,
        }));
      }
      return fresh;
    }
    const saved: Campaign = JSON.parse(raw);
    const seen = new Set<string>();
    if (Array.isArray(saved.gifts)) {
      fresh.gifts = saved.gifts.flatMap((entry) => {
        if (!entry || !validTicket(entry.ticket) || seen.has(entry.ticket.id) ||
            (!entry.old && !sessionState(entry)?.complete)) return [];
        seen.add(entry.ticket.id);
        const pending = entry.pending && isAddress(entry.pending.address) && isDigest(entry.pending.digest) ? entry.pending : undefined;
        return [{ ...entry, pending, mark: markOkay(entry.mark) ? entry.mark : undefined }];
      });
    }
    if (Array.isArray(saved.drafts)) {
      fresh.drafts = saved.drafts.filter((draft) => sessionState(draft) && !seen.has(draft.ticket.id)).slice(0, 8);
    }
    fresh.tier = saved.tier === 1 && chapterCount(fresh, 0) === 4 ? 1 : 0;
    fresh.room = isLesson(saved.room) ? saved.room : 1;
    fresh.equipped = fresh.gifts.some(({ ticket }) => ticket.id === saved.equipped && ticket.lesson === 1) ? saved.equipped : undefined;
    fresh.sound = saved.sound === true;
  } catch {
    return fresh;
  }
  return fresh;
}

export function chapterCount(campaign: Campaign, tier: Tier) {
  return new Set(campaign.gifts.filter((gift) => !gift.old && gift.ticket.tier === tier).map((gift) => gift.ticket.lesson)).size;
}

export function mergeSave(campaign: Campaign) {
  try {
    const entries = new Map(load().gifts.map((gift) => [gift.ticket.id, gift]));
    for (const gift of campaign.gifts) {
      const stored = entries.get(gift.ticket.id);
      entries.set(gift.ticket.id, stored?.mark && !gift.mark ? stored : gift);
    }
    campaign.gifts = [...entries.values()];
    localStorage.setItem(saveKey, JSON.stringify(campaign));
    return true;
  } catch {
    return false;
  }
}

export function practice(lesson: Lesson, tier: Tier): Ticket {
  return { id: crypto.randomUUID().replaceAll('-', ''), lesson, tier, seed: crypto.getRandomValues(new Uint32Array(1))[0], token: null };
}

async function callIssuer(payload: object) {
  const res = await fetch('/api/play', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    signal: AbortSignal.timeout(9000),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(typeof data?.error === 'string' ? data.error : 'The cabin service is unavailable.');
  return data;
}

export async function startSession(lesson: Lesson, tier: Tier): Promise<Session> {
  const ticket = await callIssuer({ action: 'start', lesson, tier });
  if (!validTicket(ticket) || ticket.lesson !== lesson || ticket.tier !== tier || !ticket.token) throw new Error('The cabin service sent an invalid chore.');
  return { ticket, actions: [] };
}

export async function authorize(gift: Gift, player: string): Promise<{ expires: number; signature: string }> {
  const result = await callIssuer({ action: 'permit', token: gift.ticket.token, actions: gift.actions, player });
  if (!Number.isSafeInteger(result.expires) || typeof result.signature !== 'string' ||
      !/^[A-Za-z0-9+/]{86}==$/.test(result.signature)) throw new Error('The cabin service sent an invalid permit.');
  return result;
}

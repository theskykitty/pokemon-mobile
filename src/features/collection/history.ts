import type { SavedPlace } from '@/features/collector/saved-ids';

import { conditions, variants } from './data';
import type { Condition, Variant } from './data';
import { isDay } from './purchase-day';

/** What makes copies the same. Equal ones share one group, so changes look them up by this and not by the id of a group. */
export type CopyDetails = {cardId: string; condition: Condition; variant: Variant; purchasePriceHalere?: number; /** Not known for copies saved before it could be filled in. */ purchasedOn?: string};

/** One change of the collection. Added copies have only `after`, removed and sold ones only `before`. */
export type Change = {
  id: string;
  time: number;
  kind: 'add' | 'remove' | 'sell' | 'edit';
  quantity: number;
  before?: CopyDetails;
  after?: CopyDetails;
  /** What each copy was sold for. */
  soldHalere?: number;
  /** Made by plus or minus, quick taps join into one change. */
  step?: true;
  /** Where the card was on the wishlist before this change took it off. */
  wished?: SavedPlace;
  reverted?: true;
};

export type History = {
  startedAt: number;
  /** Copies owned when the history began. */
  started: readonly (CopyDetails & {quantity: number})[];
  /** The oldest first. */
  changes: readonly Change[];
};

const historyKey = 'pokemon-collection/history/v1';
// Android can't read a value over 2 MB, and one change must not write the whole history again.
const pageSize = 200;
const joinMs = 60_000;

const pageKey = (page: number) => `${historyKey}/${page}`;
const pageCount = (changes: readonly Change[]) => Math.ceil(changes.length / pageSize);

export function sameCopyDetails(a: CopyDetails, b: CopyDetails) {
  return a.cardId === b.cardId && a.condition === b.condition && a.variant === b.variant &&
    a.purchasePriceHalere === b.purchasePriceHalere && a.purchasedOn === b.purchasedOn;
}

/** The same for copies that share one group. */
export function copyKey({cardId, condition, variant, purchasePriceHalere, purchasedOn}: CopyDetails) {
  return [cardId, condition, variant, purchasePriceHalere, purchasedOn].join('|');
}

export function detailsOf({cardId, condition, variant, purchasePriceHalere, purchasedOn}: CopyDetails): CopyDetails {
  return {cardId, condition, variant, ...(purchasePriceHalere !== undefined && {purchasePriceHalere}), ...(purchasedOn !== undefined && {purchasedOn})};
}

export const changedCard = ({before, after}: Change) => (after ?? before)?.cardId ?? '';

export function startHistory(entries: readonly (CopyDetails & {quantity: number})[]): History {
  return {startedAt: Date.now(), started: entries.map((entry) => ({...detailsOf(entry), quantity: entry.quantity})), changes: []};
}

export function recordChange(history: History, change: Omit<Change, 'id' | 'time'>): History {
  const {changes} = history;
  const time = Date.now();
  if (change.step) {
    const details = change.after ?? change.before;
    const touches = (side?: CopyDetails) => side !== undefined && details !== undefined && sameCopyDetails(side, details);
    const index = changes.findLastIndex(({before, after}) => touches(before) || touches(after));
    const last = changes[index];
    if (last?.step && !last.reverted && time >= last.time && time - last.time < joinMs) {
      const total = (last.after ? last.quantity : -last.quantity) + (change.after ? change.quantity : -change.quantity);
      const joined: Change = {
        id: last.id, time: last.time, step: true, quantity: Math.abs(total),
        ...(total > 0 ? {kind: 'add', after: details} : {kind: 'remove', before: details}),
      };
      return {...history, changes: changes.flatMap((item) => item !== last ? [item] : total === 0 ? [] : [joined])};
    }
  }
  const prefix = time.toString(36);
  let suffix = 0;
  while (changes.some(({id}) => id === `${prefix}-${suffix}`)) suffix += 1;
  return {...history, changes: [...changes, {...change, id: `${prefix}-${suffix}`, time}]};
}

export function replaceChange(history: History, change: Change): History {
  return {...history, changes: history.changes.map((item) => item.id === change.id ? change : item)};
}

/** Copies that Revert, or Redo of a reverted change, takes out of the collection and the ones it puts there instead. */
export function reversalOf({before, after, reverted}: Change) {
  return reverted ? {taken: before, given: after} : {taken: after, given: before};
}

function isPrice(value: unknown) {
  return value === undefined || (Number.isSafeInteger(value) && (value as number) >= 0);
}

function isDetails(value: unknown): value is CopyDetails {
  if (typeof value !== 'object' || value === null) return false;
  const {cardId, condition, variant, purchasePriceHalere, purchasedOn} = value as Partial<CopyDetails>;
  return typeof cardId === 'string' && condition !== undefined && conditions.includes(condition) &&
    variant !== undefined && variants.includes(variant) && isPrice(purchasePriceHalere) && (purchasedOn === undefined || isDay(purchasedOn));
}

function isQuantity(value: unknown) {
  return Number.isSafeInteger(value) && (value as number) > 0;
}

function isPlace(value: unknown) {
  if (value === undefined) return true;
  if (typeof value !== 'object' || value === null) return false;
  const {index, after} = value as Partial<SavedPlace>;
  return Number.isSafeInteger(index) && Array.isArray(after) && after.every((id) => typeof id === 'string');
}

function isChange(value: unknown): value is Change {
  if (typeof value !== 'object' || value === null) return false;
  const {id, time, kind, quantity, before, after, soldHalere, wished} = value as Partial<Change>;
  const added = kind === 'add' || kind === 'edit';
  const taken = kind === 'remove' || kind === 'sell' || kind === 'edit';
  return typeof id === 'string' && Number.isFinite(time) && (added || taken) && isQuantity(quantity) &&
    (taken ? isDetails(before) : before === undefined) && (added ? isDetails(after) : after === undefined) &&
    isPrice(soldHalere) && isPlace(wished);
}

type Storage = {multiGet: (keys: string[]) => Promise<readonly (readonly [string, string | null])[]>};

/** Null when there is no history yet. Throws when it can't be read, a broken one must not be written over. */
export async function readHistory(storage: Storage): Promise<History | null> {
  const [[, json]] = await storage.multiGet([historyKey]);
  if (json === null) return null;
  const index = JSON.parse(json) as {startedAt?: unknown; started?: unknown; pages?: unknown} | null;
  if (typeof index?.startedAt !== 'number' || !Array.isArray(index.started) || !Number.isSafeInteger(index.pages) ||
    !index.started.every((item: unknown) => isDetails(item) && isQuantity((item as {quantity?: unknown}).quantity))) {
    throw new Error('Invalid history');
  }
  const changes: Change[] = [];
  const keys = Array.from({length: index.pages as number}, (_, page) => pageKey(page));
  // Page by page, all of them at once may not fit into what Android reads in one go.
  for (const key of keys) {
    const [[, page]] = await storage.multiGet([key]);
    const items: unknown = page === null ? null : JSON.parse(page);
    if (!Array.isArray(items) || !items.every(isChange) || changes.length % pageSize !== 0) throw new Error('Invalid history');
    changes.push(...items);
  }
  return {startedAt: index.startedAt, started: index.started, changes};
}

/** Only the parts that differ from what is already saved. */
export function historyWrites(history: History, saved: History | null): [string, string][] {
  const writes: [string, string][] = [];
  const pages = pageCount(history.changes);
  if (!saved || pages !== pageCount(saved.changes)) {
    writes.push([historyKey, JSON.stringify({startedAt: history.startedAt, started: history.started, pages})]);
  }
  for (let page = 0; page < pages; page += 1) {
    const start = page * pageSize;
    const items = history.changes.slice(start, start + pageSize);
    const before = saved?.changes.slice(start, start + pageSize);
    if (before?.length !== items.length || items.some((item, index) => item !== before[index])) {
      writes.push([pageKey(page), JSON.stringify(items)]);
    }
  }
  return writes;
}

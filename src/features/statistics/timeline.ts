import { getCard } from '@/features/collection/data';
import { copyKey, type Change, type CopyDetails, type History } from '@/features/collection/history';
import { dateOf } from '@/features/collection/purchase-day';
import { marketValue, marketValueAt } from '@/features/collector/market-data';

const dayMs = 24 * 60 * 60 * 1000;
const minSteps = 8;
const maxSteps = 60;
const maxMonths = 6;

/** Copies that came and left together. The price is the last one known, wherever in time it was filled in. */
export type Lot = {
  cardId: string;
  quantity: number;
  priceHalere?: number;
  /** Not known for copies owned before the history began. */
  added?: number;
  gone?: number;
  /** Not filled in for every copy. */
  purchasedOn?: string;
};
type OpenLot = {quantity: number; added?: number};
type Waiting = {change: Change; quantity: number};

function listOf<T>(lists: Map<string, T[]>, key: string) {
  let list = lists.get(key);
  if (!list) lists.set(key, list = []);
  return list;
}

/** Follows every copy through the changes that were not reverted. Of equal copies the newest one is meant. */
export function lotsOf({started, changes}: Pick<History, 'started' | 'changes'>): Lot[] {
  const open = new Map<string, {details: CopyDetails; lots: OpenLot[]}>();
  // An old addition can be reverted after its copies left again. Such a change takes copies that came later.
  const waiting = new Map<string, Waiting[]>();
  const gone: Lot[] = [];

  function pass({before, after}: Change, quantity: number, added: number | undefined, time: number) {
    if (after) put(after, quantity, added, time);
    else if (before) gone.push({cardId: before.cardId, quantity, priceHalere: before.purchasePriceHalere, purchasedOn: before.purchasedOn, added, gone: time});
  }

  function put(details: CopyDetails, quantity: number, added: number | undefined, time: number) {
    const key = copyKey(details);
    const queue = listOf(waiting, key);
    let left = quantity;
    while (left > 0 && queue.length > 0) {
      const next = queue[0];
      const count = Math.min(left, next.quantity);
      next.quantity -= count;
      left -= count;
      if (next.quantity === 0) queue.shift();
      pass(next.change, count, added, time);
    }
    if (left === 0) return;
    const group = open.get(key) ?? {details, lots: []};
    group.lots.push({quantity: left, added});
    open.set(key, group);
  }

  for (const {quantity, ...details} of started) put(details, quantity, undefined, 0);
  for (const change of changes) {
    if (change.reverted) continue;
    if (!change.before) {
      pass(change, change.quantity, change.time, change.time);
      continue;
    }
    const key = copyKey(change.before);
    const lots = open.get(key)?.lots ?? [];
    const taken: OpenLot[] = [];
    let left = change.quantity;
    while (left > 0 && lots.length > 0) {
      const lot = lots[lots.length - 1];
      const count = Math.min(left, lot.quantity);
      lot.quantity -= count;
      left -= count;
      if (lot.quantity === 0) lots.pop();
      taken.push({quantity: count, added: lot.added});
    }
    if (left > 0) listOf(waiting, key).push({change, quantity: left});
    for (const lot of taken) pass(change, lot.quantity, lot.added, change.time);
  }

  const owned = [...open.values()].flatMap(({details, lots}) =>
    lots.map((lot): Lot => ({cardId: details.cardId, priceHalere: details.purchasePriceHalere, purchasedOn: details.purchasedOn, ...lot})));
  return [...gone, ...owned];
}

export type ProfitPoint = {worth: number; paid: number};

/** Worth and paid of the copies with a known price since the history began. */
export function profitPoints(lots: readonly Lot[], startedAt: number, now: number, today: ProfitPoint): ProfitPoint[] {
  const days = (now - startedAt) / dayMs;
  const steps = Math.max(minSteps, Math.min(maxSteps, Math.ceil(days)));
  const times = Array.from({length: steps}, (_, index) => startedAt + (now - startedAt) * index / steps);
  const points = times.map(() => ({worth: 0, paid: 0}));
  const prices = new Map<string, number[]>();
  for (const {cardId, quantity, priceHalere, added = -Infinity, gone = Infinity} of lots) {
    const card = getCard(cardId);
    if (!card || priceHalere === undefined) continue;
    let known = prices.get(cardId);
    if (!known) prices.set(cardId, known = times.map((time) => marketValueAt(card, time)));
    for (let index = 0; index < steps; index += 1) {
      if (times[index] < added || times[index] >= gone) continue;
      points[index].worth += known[index] * quantity;
      points[index].paid += priceHalere * quantity;
    }
  }
  return [...points, today];
}

/** Compares only copies with a known purchase price, zero is a known price too. */
export function profitFor(entries: readonly (Pick<CopyDetails, 'cardId' | 'purchasePriceHalere'> & {quantity: number})[]) {
  const result = {paid: 0, worth: 0, priced: 0, copies: 0};
  for (const {cardId, quantity, purchasePriceHalere} of entries) {
    const card = getCard(cardId);
    if (!card) continue;
    result.copies += quantity;
    if (purchasePriceHalere === undefined) continue;
    result.priced += quantity;
    result.paid += purchasePriceHalere * quantity;
    result.worth += marketValue(card) * quantity;
  }
  return result;
}

/** Null without a sale that has both prices. */
export function salesProfit(changes: readonly Change[]) {
  let profit: number | null = null;
  for (const {kind, reverted, quantity, before, soldHalere} of changes) {
    const paid = before?.purchasePriceHalere;
    if (kind !== 'sell' || reverted || paid === undefined || soldHalere === undefined) continue;
    profit = (profit ?? 0) + (soldHalere - paid) * quantity;
  }
  return profit;
}

type Added = {cards: number; spent: number};
export type Month = Added & {start: number; sets: Map<string, Added>; /** Over before the history began and without a purchase, so nothing is known about it. */ unknown: boolean};

/** Copies bought in each of the last months. Without a purchase day it is the day they were added. */
export function monthsOf(lots: readonly Lot[], startedAt: number, now: number): Month[] {
  const today = new Date(now);
  const months: Month[] = [];
  const bought = lots.map(({purchasedOn, added}) => purchasedOn ? dateOf(purchasedOn).getTime() : added);
  for (let back = maxMonths - 1; back >= 0; back -= 1) {
    const start = new Date(today.getFullYear(), today.getMonth() - back, 1).getTime();
    const end = new Date(today.getFullYear(), today.getMonth() - back + 1, 1).getTime();
    const month = {start, cards: 0, spent: 0, sets: new Map<string, Added>(), unknown: false};
    for (const [index, {cardId, quantity, priceHalere = 0}] of lots.entries()) {
      const time = bought[index];
      if (time === undefined || time < start || time >= end) continue;
      month.cards += quantity;
      month.spent += priceHalere * quantity;
      const setId = getCard(cardId)?.setId;
      if (!setId) continue;
      const known = month.sets.get(setId) ?? {cards: 0, spent: 0};
      month.sets.set(setId, {cards: known.cards + quantity, spent: known.spent + priceHalere * quantity});
    }
    month.unknown = month.cards === 0 && end <= startedAt;
    months.push(month);
  }
  return months;
}

/** The sets with the most cards from these months. */
export function topSets(months: readonly Month[], count: number) {
  const cards = new Map<string, number>();
  for (const {sets} of months) for (const [id, added] of sets) cards.set(id, (cards.get(id) ?? 0) + added.cards);
  return [...cards].sort((a, b) => b[1] - a[1]).slice(0, count).map(([id]) => id);
}

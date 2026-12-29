import type { History } from '@/features/collection/history';
import type { OwnedEntry } from '@/features/collection/ownership';

import { holdingsFor, type Holding } from './holdings';

export const collectionSorts = [
  {value: 'rarest', label: 'Rarest'},
  {value: 'recent', label: 'Recent'},
] as const;
export type CollectionSort = (typeof collectionSorts)[number]['value'];

export type OrderedHolding = Holding & {
  /** When the latest copy came in. Undefined for cards owned before the history began and changed since. */
  added?: number;
};

/** From the most common to the rarest. The sets name their rarities differently, so similar ones share a level. */
const rarityLevels: readonly (readonly string[])[] = [
  ['Common'],
  ['Uncommon'],
  ['Promo', 'None'],
  ['Rare'],
  ['Holo Rare', 'Pikachu Rare'],
  ['Double rare', 'Holo Rare V', 'Radiant Rare', 'ACE SPEC Rare'],
  ['Holo Rare VMAX', 'Holo Rare VSTAR'],
  ['Illustration rare'],
  ['Ultra Rare', 'Full Art Trainer', 'Mega Attack Rare'],
  ['Special illustration rare', 'Secret Rare', 'RGB Rare'],
  ['Hyper rare', 'Mega Hyper Rare', 'Futuristic Rare'],
];
const rarityLevel = new Map(rarityLevels.flatMap((names, level) => names.map((name) => [name, level] as const)));

function lastAdditions(entries: readonly OwnedEntry[], history: History | null) {
  const added = new Map<string, number>();
  const note = (cardId: string, time: number) => added.set(cardId, Math.max(added.get(cardId) ?? 0, time));
  for (const {kind, after, time, reverted} of history?.changes ?? []) {
    if (kind === 'add' && after && !reverted) note(after.cardId, time);
  }
  // Older cards have only the time of their last change, which since the history began can be a mere edit.
  for (const {cardId, updatedAt} of entries) {
    if (updatedAt !== undefined && updatedAt < (history?.startedAt ?? Infinity)) note(cardId, updatedAt);
  }
  return added;
}

/** The latest addition decides between cards of the same rarity, and rarity between cards added at the same time. */
export function orderCollection(entries: readonly OwnedEntry[], history: History | null, sort: CollectionSort): OrderedHolding[] {
  const added = lastAdditions(entries, history);
  const level = ({card}: Holding) => rarityLevel.get(card.rarity ?? '') ?? -1;
  // Entries are stored oldest first.
  return holdingsFor([...entries].reverse())
    .map((holding): OrderedHolding => ({...holding, added: added.get(holding.card.id)}))
    .sort((a, b) => {
      const rarity = level(b) - level(a);
      const recency = (b.added ?? 0) - (a.added ?? 0);
      return sort === 'rarest' ? rarity || recency : recency || rarity;
    });
}

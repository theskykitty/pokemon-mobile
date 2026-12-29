import { getCard, type Card } from '@/features/collection/data';
import type { OwnedEntry } from '@/features/collection/ownership';

import { marketValue } from './market-data';

export type Holding = {card: Card; quantity: number; lastUpdated: number};

export function holdingsFor(entries: readonly OwnedEntry[]): Holding[] {
  const holdings = new Map<string, Holding>();
  for (const entry of entries) {
    const holding = holdings.get(entry.cardId);
    if (holding) {
      holding.quantity += entry.quantity;
      holding.lastUpdated = Math.max(holding.lastUpdated, entry.updatedAt ?? 0);
    } else {
      const card = getCard(entry.cardId);
      if (card) holdings.set(entry.cardId, {card, quantity: entry.quantity, lastUpdated: entry.updatedAt ?? 0});
    }
  }
  return Array.from(holdings.values());
}

export function holdingValue({card, quantity}: Holding) {
  return marketValue(card) * quantity;
}

export function collectionValue(holdings: readonly Holding[]) {
  return holdings.reduce((total, holding) => total + holdingValue(holding), 0);
}

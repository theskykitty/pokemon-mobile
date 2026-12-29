import type { History } from '@/features/collection/history';

import type { Holding } from './holdings';
import { marketHistory, marketPercentage, marketRanges, type MarketRange } from './market-data';

/** One short thing worth knowing about the collection. */
export type CollectionFact = {
  /** Shown first and in color, only for a gain or a loss. */
  change?: {text: string; gain: boolean};
  text: string;
  /** What Statistics should open with, so it shows the same numbers. */
  range?: MarketRange;
};

const [, week, , year] = marketRanges;
const monthName = new Intl.DateTimeFormat('en-GB', {month: 'long'});
const cards = (count: number) => `${count} ${count === 1 ? 'card' : 'cards'}`;
const monthOf = (time: number) => {
  const date = new Date(time);
  return date.getFullYear() * 12 + date.getMonth();
};

function additionsByMonth(history: History | null) {
  const months = new Map<number, number>();
  for (const {kind, time, quantity, reverted} of history?.changes ?? []) {
    if (kind === 'add' && !reverted) months.set(monthOf(time), (months.get(monthOf(time)) ?? 0) + quantity);
  }
  return months;
}

/** Only facts that are true right now. There is always at least one, how many sets the cards come from. */
export function collectionFacts(holdings: readonly Holding[], history: History | null, now = Date.now()): CollectionFact[] {
  const facts: CollectionFact[] = [];

  const past = marketHistory(holdings, week).map(({halere}) => halere);
  const change = past[past.length - 1] - past[0];
  const percent = marketPercentage(change, past[0]);
  if (percent && change !== 0) {
    facts.push({change: {text: `${change > 0 ? '+' : '−'}${percent}`, gain: change > 0}, text: 'this week', range: week});
  }

  const values = marketHistory(holdings, year).map(({halere}) => halere);
  if (values[values.length - 1] > Math.max(...values.slice(0, -1))) facts.push({text: 'Highest value in a year', range: year});

  const months = additionsByMonth(history);
  const added = months.get(monthOf(now)) ?? 0;
  if (added > 1) facts.push({text: `${cards(added)} added this month`});
  // The record means something only when there is another month to beat.
  const [best, second] = [...months].sort(([, a], [, b]) => b - a);
  if (second && best[1] > second[1]) {
    facts.push({text: `Most cards added in ${monthName.format(new Date(Math.floor(best[0] / 12), best[0] % 12))}`});
  }

  const sets = new Set(holdings.map(({card}) => card.setId)).size;
  facts.push({text: `${cards(holdings.reduce((sum, {quantity}) => sum + quantity, 0))} from ${sets} ${sets === 1 ? 'set' : 'sets'}`});
  return facts;
}

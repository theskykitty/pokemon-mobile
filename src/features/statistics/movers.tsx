import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, View } from 'react-native';

import { toneFor } from '@/design';
import { PageEntrance, TabEntrance } from '@/components/tab-entrance';
import { formatPrice, type Card } from '@/features/collection/data';
import { CardRow } from '@/features/collector/cards';
import { holdingValue, type Holding } from '@/features/collector/holdings';
import { marketHistory, marketPercentage, type MarketRange } from '@/features/collector/market-data';

export const moverFilters = [
  {value: 'all', label: 'All'},
  {value: 'gainers', label: 'Gainers'},
  {value: 'losers', label: 'Losers'},
] as const;
export type MoverFilter = (typeof moverFilters)[number]['value'];

// Spreads the rows further apart than page sections (72 ms instead of 45), so they clearly arrive one by one.
const cascade = 1.6;

export type Mover = {holding: Holding; value: number; opening: number; change: number; ratio: number};

export function moversFor(holdings: readonly Holding[], range: MarketRange): Mover[] {
  return holdings.map((holding) => {
    const value = holdingValue(holding);
    // A card released within the range starts from zero, so compare with its first real price.
    const opening = marketHistory([holding], range).find(({halere}) => halere > 0)?.halere ?? value;
    const change = value - opening;
    return {holding, value, opening, change, ratio: Math.abs(change / opening)};
  });
}

/** The biggest change in percent first. */
export function rankMovers(movers: readonly Mover[], filter: MoverFilter) {
  return movers
    .filter(({change}) => filter === 'all' || (filter === 'gainers' ? change > 0 : change < 0))
    .sort((a, b) => b.ratio - a.ratio);
}

/** Null when there is nothing to compare with. */
export function signedPercentage(change: number, base: number) {
  const percent = marketPercentage(change, base);
  return percent && `${change > 0 ? '+' : change < 0 ? '−' : ''}${percent}`;
}

export function openCard(card: Card) {
  router.push({pathname: '/card/[id]', params: {id: card.id}});
}

/** CardRow with its price read out too, a screen reader gets only the name of the card from it. */
export function PricedCardRow({card, amount, caption, captionColor, spoken}: {
  card: Card; amount: string; caption?: string; captionColor?: string; spoken: string;
}) {
  const open = () => openCard(card);
  const row = <CardRow card={card} onPress={open} amount={amount} caption={caption} captionColor={captionColor} />;
  if (Platform.OS === 'web') return row;
  return (
    <View accessible accessibilityRole="button" accessibilityLabel={`${card.name}, ${card.set}, ${card.number}, ${spoken}`}
      onAccessibilityTap={open} accessibilityActions={[{name: 'activate'}]}
      onAccessibilityAction={({nativeEvent}) => { if (nativeEvent.actionName === 'activate') open(); }}>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>{row}</View>
    </View>
  );
}

export function MoverRow({mover: {holding: {card, quantity}, value, opening, change}}: {mover: Mover}) {
  const percent = signedPercentage(change, opening);
  const amount = formatPrice(value);
  const spoken = [
    quantity > 1 && `${quantity} copies`, amount,
    change === 0 ? 'no change' : `${change > 0 ? 'up' : 'down'} ${marketPercentage(change, opening)}`,
  ].filter(Boolean).join(', ');
  return <PricedCardRow card={card} amount={amount} spoken={spoken}
    caption={`${quantity > 1 ? `×${quantity} · ` : ''}${percent}`} captionColor={toneFor(change)} />;
}

/** Arrives with the page, and again with the same motion whenever the list it belongs to changes. */
export function ListEntrance({list, order, children}: {list: string; order: number; children: ReactNode}) {
  return (
    <TabEntrance order={4 + order}>
      <PageEntrance key={list}><TabEntrance order={order * cascade}>{children}</TabEntrance></PageEntrance>
    </TabEntrance>
  );
}

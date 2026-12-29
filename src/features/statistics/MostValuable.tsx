import { formatPrice } from '@/features/collection/data';
import type { Holding } from '@/features/collector/holdings';
import { marketValue } from '@/features/collector/market-data';

import { PricedCardRow } from './movers';
import { Section } from './Section';

const maxCards = 5;

/** Ranked by the price of one copy, however many there are. */
export function MostValuable({holdings}: {holdings: readonly Holding[]}) {
  const cards = holdings.map(({card}) => ({card, price: marketValue(card)}))
    .sort((a, b) => b.price - a.price).slice(0, maxCards);
  return (
    <Section title="Most valuable">
      {cards.map(({card, price}) => <PricedCardRow key={card.id} card={card} amount={formatPrice(price)} spoken={formatPrice(price)} />)}
    </Section>
  );
}

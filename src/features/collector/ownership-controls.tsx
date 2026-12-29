import { StyleSheet, Text, View } from 'react-native';

import { Touch } from '@/components/collector-motion';
import { ActionButton } from '@/components/collector-ui';
import { colors, ds, type } from '@/design';
import { formatPrice, variantLabels, type Card } from '@/features/collection/data';
import type { OwnedEntry } from '@/features/collection/ownership';
import { dayText } from '@/features/collection/purchase-day';

import { ConditionBadge } from './condition-badge';
import { brightGlass } from './detail-glass';
import { marketPercentage, marketValue } from './market-data';

function formatReturn(gain: number) {
  const sign = gain > 0 ? '+' : gain < 0 ? '−' : '';
  return `${sign}${marketPercentage(gain, 1)}`;
}

/** What the owned copies cost. One missing purchase price would make the return a guess. */
function paidFor(copies: readonly OwnedEntry[]) {
  if (copies.length === 0 || copies.some((entry) => entry.purchasePriceHalere === undefined)) return undefined;
  return copies.reduce((total, entry) => total + (entry.purchasePriceHalere ?? 0) * entry.quantity, 0);
}

/** One group of the same copies: which variant, when it was bought and for how much. */
function OwnedCopy({card, entry, onPress}: {card: Card; entry: OwnedEntry; onPress: () => void}) {
  const {quantity, purchasePriceHalere: paid} = entry;
  const name = variantLabels[entry.variant];
  const bought = entry.purchasedOn && dayText(entry.purchasedOn);
  const price = paid === undefined ? undefined : `${quantity > 1 ? `${quantity} × ` : ''}${formatPrice(paid)}`;
  const gain = paid ? (marketValue(card) - paid) / paid : undefined;
  const label = [`${quantity} ${name}`, entry.condition, bought && `bought ${bought}`, paid !== undefined && `paid ${formatPrice(paid)}${quantity > 1 ? ' each' : ''}`,
    gain !== undefined && `return ${formatReturn(gain)}`].filter(Boolean).join(', ');
  return (
    <Touch accessibilityRole="button" accessibilityLabel={label} accessibilityHint="Opens your copies" onPress={onPress} style={styles.copy}>
      <View style={styles.about}>
        <View style={styles.heading}>
          <Text numberOfLines={1} style={[type.row, styles.name]}>{name}{quantity > 1 && !price ? ` ×${quantity}` : ''}</Text>
          <ConditionBadge condition={entry.condition} />
        </View>
        {bought && <Text numberOfLines={1} style={type.meta}>{bought}</Text>}
      </View>
      {price && <View style={styles.cost}>
        <Text numberOfLines={1} style={[type.row, styles.numbers]}>{price}</Text>
        {gain !== undefined && <Text numberOfLines={1} style={[type.meta, styles.numbers,
          gain !== 0 && {color: gain > 0 ? colors.positive : colors.negative}]}>{formatReturn(gain)}</Text>}
      </View>}
    </Touch>
  );
}

/** The owned copies, with a total when there are more kinds of them. They are edited in the panel behind the Owned button. */
export function CollectionSection({card, copies, error, onRetry, onCopies}: {
  card: Card; copies: readonly OwnedEntry[]; error: string | null; onRetry: () => void; onCopies: () => void;
}) {
  if (error) return (
    <View style={styles.section}>
      <Text accessibilityLiveRegion="polite" style={type.secondary}>{error}</Text>
      <ActionButton secondary label="Try again" onPress={onRetry} />
    </View>
  );

  return (
    <View style={styles.copies}>
      {copies.map((entry) => <OwnedCopy key={entry.id} card={card} entry={entry} onPress={onCopies} />)}
      {copies.length > 1 && <Total card={card} copies={copies} />}
    </View>
  );
}

function Total({card, copies}: {card: Card; copies: readonly OwnedEntry[]}) {
  const paid = paidFor(copies);
  if (paid === undefined) return null;
  const quantity = copies.reduce((total, entry) => total + entry.quantity, 0);
  const gain = paid ? (marketValue(card) * quantity - paid) / paid : undefined;
  return (
    <View style={styles.stats}>
      <View accessible style={styles.stat}>
        <Text style={type.meta}>Paid</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.statValue}>{formatPrice(paid)}</Text>
      </View>
      {gain !== undefined && <View accessible style={styles.stat}>
        <Text style={type.meta}>Return</Text>
        <Text numberOfLines={1} style={[styles.statValue, gain !== 0 && {color: gain > 0 ? colors.positive : colors.negative}]}>{formatReturn(gain)}</Text>
      </View>}
    </View>
  );
}

const styles = StyleSheet.create({
  copies: {gap: ds.space.sm},
  copy: {flexDirection: 'row', alignItems: 'center', gap: ds.space.md, paddingVertical: ds.space.md, paddingHorizontal: ds.space.lg, borderRadius: ds.radius.medium, ...brightGlass},
  about: {flex: 1, minWidth: 0, gap: ds.space.hair},
  heading: {flexDirection: 'row', alignItems: 'center', gap: ds.space.xs},
  name: {flexShrink: 1},
  cost: {alignItems: 'flex-end', gap: ds.space.hair},
  numbers: {fontVariant: ['tabular-nums']},
  section: {gap: ds.space.lg},
  stats: {flexDirection: 'row', paddingVertical: ds.space.xs},
  stat: {flex: 1, minWidth: 0, alignItems: 'center', gap: ds.space.xxs, paddingHorizontal: ds.space.xxs},
  statValue: {...ds.font.control, color: colors.ink, fontVariant: ['tabular-nums']},
});

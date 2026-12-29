import { StyleSheet, Text, View } from 'react-native';

import { Touch } from '@/components/collector-motion';
import { colors, ds, type } from '@/design';

import { chartRest } from './chart-colors';
import { Segment, segmentGap } from './Segment';

export type Part = {id: string; name: string; value: number; amount: string; color: string; onPress?: () => void};

// Segments stay in their places when the parts change, so the strip moves from one view to the other.
const places = Array.from({length: 12}, (_, index) => index);

/** A whole split into colors, with a row for each of them. */
export function Parts({parts}: {parts: readonly Part[]}) {
  const total = parts.reduce((sum, {value}) => sum + value, 0);
  return <>
    {/* The rows below say the same in words. */}
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.strip}>
      {places.map((place) => <Segment key={place} share={total > 0 ? (parts[place]?.value ?? 0) / total : 0}
        color={parts[place]?.color ?? chartRest} style={styles.segment} />)}
    </View>
    {parts.map((part) => <PartRow key={part.id} part={part} total={total} />)}
  </>;
}

function PartRow({part: {name, value, amount, color, onPress}, total}: {part: Part; total: number}) {
  const percent = total > 0 ? Math.round(value / total * 100) : 0;
  const share = percent === 0 ? '<1%' : `${percent}%`;
  const label = `${name}, ${amount}, ${share}`;
  const content = <>
    <View style={[styles.key, {backgroundColor: color}]} />
    <Text numberOfLines={2} style={[type.secondary, styles.name]}>{name}</Text>
    <Text style={[type.secondary, styles.numbers, styles.amount]}>{amount}</Text>
    <Text style={[type.secondary, styles.numbers, styles.share]}>{share}</Text>
  </>;
  if (!onPress) return <View accessible accessibilityLabel={label} style={styles.row}>{content}</View>;
  return <Touch accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.row}>{content}</Touch>;
}

const styles = StyleSheet.create({
  // The last gap reaches past the margin, so the strip itself ends on it.
  strip: {flexDirection: 'row', height: 18, marginVertical: ds.space.md, marginRight: -segmentGap},
  segment: {borderRadius: ds.radius.bar},
  row: {minHeight: 33, flexDirection: 'row', alignItems: 'center', gap: ds.space.sm},
  key: {width: 10, height: 10, borderRadius: ds.radius.key},
  name: {flex: 1, minWidth: 0},
  numbers: {fontVariant: ['tabular-nums']},
  amount: {color: colors.muted},
  share: {minWidth: 40, textAlign: 'right'},
});

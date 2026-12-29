import { StyleSheet, Text, View } from 'react-native';

import { ds, type } from '@/design';

import type { Bar } from './card-stats';
import { chartRest } from './chart-colors';

const barHeight = 72;
const emptyBar = 2;

/** Copies in each range, the number stands on its bar. */
export function CountBars({bars, color, unit}: {bars: readonly Bar[]; color: string; unit?: string}) {
  const highest = Math.max(1, ...bars.map(({count}) => count));
  return (
    <View style={styles.bars}>
      {bars.map(({label, count}) => (
        <View key={label} accessible accessibilityLabel={`${label}${unit ? ` ${unit}` : ''}, ${count} ${count === 1 ? 'card' : 'cards'}`} style={styles.column}>
          {count > 0 && <Text style={[type.meta, styles.count]}>{count}</Text>}
          <View style={[styles.bar, {height: Math.max(emptyBar, count / highest * barHeight), backgroundColor: count > 0 ? color : chartRest}]} />
          <Text numberOfLines={1} adjustsFontSizeToFit style={[type.meta, styles.label]}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bars: {flexDirection: 'row', alignItems: 'flex-end', gap: ds.space.sm, minHeight: barHeight + 44},
  // Few bars stay as wide as five of them would be, from the left margin.
  column: {flex: 1, minWidth: 0, maxWidth: '20%', alignItems: 'center'},
  count: {marginBottom: ds.space.xxs, fontVariant: ['tabular-nums']},
  bar: {alignSelf: 'stretch', borderTopLeftRadius: ds.radius.bar, borderTopRightRadius: ds.radius.bar},
  label: {marginTop: ds.space.xs},
});

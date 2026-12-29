import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { colors, ds, type } from '@/design';
import { easeOut, Touch } from '@/components/collector-motion';
import { catalogSets } from '@/features/collection/data';

import { wholePrice } from './change-text';
import { chartRest, setColor } from './chart-colors';
import { Section } from './Section';
import { Segment, segmentGap } from './Segment';
import { monthsOf, topSets, type Lot, type Month } from './timeline';
import { TogglePills } from './TogglePills';

const modes = [
  {value: 'cards', label: 'Cards'},
  {value: 'spent', label: 'Spent'},
] as const;
type Mode = (typeof modes)[number]['value'];

const maxSets = 5;
const barHeight = 88;
/** An empty month still shows where its bar would be. */
const emptyBar = 2;
const motion = {duration: ds.motion.resize, easing: easeOut};
const monthName = new Intl.DateTimeFormat('en-GB', {month: 'long'});
const shortMonth = new Intl.DateTimeFormat('en-US', {month: 'short'});

function amountOf(month: Month, mode: Mode) {
  if (mode === 'spent') return wholePrice(month.spent);
  return `${month.cards > 0 ? '+' : ''}${month.cards} ${month.cards === 1 ? 'card' : 'cards'}`;
}

export function Activity({lots, startedAt, now}: {lots: readonly Lot[]; startedAt: number; now: number}) {
  const [mode, setMode] = useState<Mode>('cards');
  const [picked, setPicked] = useState<number | null>(null);
  const months = monthsOf(lots, startedAt, now);
  const current = months.find(({start}) => start === picked) ?? months[months.length - 1];
  const sets = topSets(months, maxSets);
  const any = months.some(({cards}) => cards > 0);
  const rest = months.some((month) => [...month.sets.keys()].some((id) => !sets.includes(id)));
  const highest = Math.max(1, ...months.map((month) => month[mode]));
  return (
    <Section title="Activity">
      <View style={styles.summary}>
        <Text style={[type.secondary, styles.numbers]}>{shortMonth.format(current.start)} · {amountOf(current, mode)}</Text>
        <TogglePills options={modes} value={mode} onChange={setMode} />
      </View>
      <View style={styles.bars}>
        {months.map((month) => <Bar key={month.start} month={month} mode={mode} sets={sets} share={month[mode] / highest} selected={month === current} name={shortMonth.format(month.start)} 
          label={`${monthName.format(month.start)}, ${amountOf(month, mode)}`} onPress={() => setPicked(month.start)} />)}
      </View>
      {any && <View style={styles.keys}>
        {sets.map((id) => <SetKey key={id} name={catalogSets.find((set) => set.id === id)?.name ?? id} color={setColor(id)} />)}
        {rest && <SetKey name="Other sets" color={chartRest} />}
      </View>}
    </Section>
  );
}

function SetKey({name, color}: {name: string; color: string}) {
  return (
    <View accessible style={styles.key}>
      <View style={[styles.dot, {backgroundColor: color}]} />
      <Text style={type.meta}>{name}</Text>
    </View>
  );
}

function Bar({month, mode, sets, share, selected, name, label, onPress}: {
  month: Month; mode: Mode; sets: readonly string[]; share: number; selected: boolean; name: string; label: string; onPress: () => void;
}) {
  const reduced = useReducedMotion();
  const total = month[mode];
  const size = Math.max(emptyBar, share * barHeight);
  const height = useSharedValue(size);
  useEffect(() => { height.set(reduced ? size : withTiming(size, motion)); }, [height, reduced, size]);
  const bar = useAnimatedStyle(() => ({height: height.get()}));
  const parts = sets.map((id) => month.sets.get(id)?.[mode] ?? 0);
  const rest = total - parts.reduce((sum, part) => sum + part, 0);
  return (
    <Touch accessibilityRole="button" accessibilityLabel={month.unknown ? `${name}, before your history` : label}
      accessibilityState={{selected, disabled: month.unknown}} disabled={month.unknown} onPress={onPress} style={styles.month}>
      <Animated.View style={[styles.bar, bar]}>
        <View style={styles.stack}>
        <Segment upright share={total > 0 ? rest / total : 1} color={chartRest} />
        {sets.map((id, index) => <Segment key={id} upright share={total > 0 ? parts[index] / total : 0} color={setColor(id)} />).reverse()}
        </View>
      </Animated.View>
      <View style={[styles.name, selected && styles.selected]}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[type.meta, selected && styles.selectedName]}>{name}</Text>
      </View>
    </Touch>
  );
}

const styles = StyleSheet.create({
  numbers: {fontVariant: ['tabular-nums']},
  summary: {minHeight: 32, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: ds.space.sm},
  bars: {flexDirection: 'row', gap: ds.space.sm, marginTop: ds.space.sm},
  month: {flexGrow: 1, flexShrink: 1, flexBasis: 0, alignItems: 'center', justifyContent: 'flex-end', gap: ds.space.xs, minHeight: 120},
  // The last gap reaches under the bar, so the lowest color stands on the baseline.
  bar: {width: 27, borderTopLeftRadius: ds.radius.bar, borderTopRightRadius: ds.radius.bar, overflow: 'hidden'},
  stack: {flex: 1, marginBottom: -segmentGap},
  name: {minWidth: 40, paddingHorizontal: ds.space.xs, paddingVertical: ds.space.hair, borderRadius: ds.radius.artHero, alignItems: 'center'},
  selected: {backgroundColor: colors.selected},
  selectedName: {color: colors.ink},
  keys: {flexDirection: 'row', flexWrap: 'wrap', columnGap: ds.space.lg, rowGap: ds.space.xxs, marginTop: ds.space.md},
  key: {flexDirection: 'row', alignItems: 'center', gap: ds.space.xs},
  dot: {width: 10, height: 10, borderRadius: ds.radius.key},
});

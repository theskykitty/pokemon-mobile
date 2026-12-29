import { StyleSheet, Text, View } from 'react-native';

import { colors, ds, glowFor, toneFor, type } from '@/design';
import type { History } from '@/features/collection/history';
import type { OwnedEntry } from '@/features/collection/ownership';

import { wholeDelta, wholePrice } from './change-text';
import { LineKey, ProfitChart } from './ProfitChart';
import { Section } from './Section';
import { profitFor, profitPoints, salesProfit, type Lot } from './timeline';

export function Profit({entries, history, lots, now}: {
  entries: readonly OwnedEntry[]; /** Null when it can't be read. */ history: History | null; lots: readonly Lot[]; now: number;
}) {
  const {paid, worth, priced, copies} = profitFor(entries);
  const sales = history && salesProfit(history.changes);
  if (priced === 0 && sales === null) return null;
  const profit = worth - paid;
  const color = toneFor(profit);
  const glow = glowFor(profit);
  const points = history && priced > 0 ? profitPoints(lots, history.startedAt, now, {worth, paid}) : null;
  return (
    <Section title="Profit">
      {priced > 0 && <>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[type.title, styles.result, {color}]}>{wholeDelta(profit)}</Text>
        {points && history ? <>
          <ProfitChart points={points} startedAt={history.startedAt} color={glow} />
          <View style={styles.keys}>
            <LineKey label="Worth" halere={worth} color={color} line={glow} />
            <LineKey label="Paid" halere={paid} color={colors.muted} line={colors.soft} dotted />
          </View>
        </> : <>
          <Line label="Paid" amount={wholePrice(paid)} />
          <Line label="Worth now" amount={wholePrice(worth)} />
        </>}
        {priced < copies && <Text style={[type.meta, styles.note]}>Based on {priced} of {copies} copies</Text>}
      </>}
      {sales !== null && <View style={priced > 0 && styles.sales}><Line label="From sales" amount={wholeDelta(sales)} color={toneFor(sales)} /></View>}
    </Section>
  );
}

function Line({label, amount, color = colors.ink}: {label: string; amount: string; color?: string}) {
  return (
    <View accessible style={styles.line}>
      <Text style={[type.secondary, styles.label]}>{label}</Text>
      <Text style={[type.row, styles.numbers, {color}]}>{amount}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  result: {fontFamily: ds.family.semibold, fontVariant: ['tabular-nums']},
  numbers: {fontVariant: ['tabular-nums']},
  keys: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: ds.space.md, rowGap: ds.space.xxs},
  line: {minHeight: 36, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: ds.space.md},
  label: {color: colors.muted},
  note: {marginTop: ds.space.xs},
  sales: {marginTop: ds.space.xs},
});

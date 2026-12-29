import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { formatPrice } from '@/features/collection/data';
import { holdingValue, type Holding } from '@/features/collector/holdings';

import { chartRest, rarityColor, setColor } from './chart-colors';
import { Parts, type Part } from './Parts';
import { Section } from './Section';
import { pillPadding, TogglePills } from './TogglePills';

const modes = [
  {value: 'set', label: 'Set'},
  {value: 'rarity', label: 'Rarity'},
] as const;
type Mode = (typeof modes)[number]['value'];

const maxParts = 5;

type Group = {id: string; name: string; value: number};

/** The most valuable groups, then everything else together. Cards without a rarity belong there too. */
export function valueParts(holdings: readonly Holding[], mode: Mode) {
  const groups = new Map<string, Group>();
  let total = 0;
  for (const holding of holdings) {
    const {setId, set, rarity} = holding.card;
    const value = holdingValue(holding);
    total += value;
    const id = mode === 'set' ? setId : rarity;
    if (!id) continue;
    const known = groups.get(id);
    if (known) known.value += value;
    else groups.set(id, {id, name: mode === 'set' ? set : id, value});
  }
  const top = [...groups.values()].sort((a, b) => b.value - a.value).slice(0, maxParts);
  return {top, other: total - top.reduce((sum, {value}) => sum + value, 0)};
}

export function ValueBy({holdings}: {holdings: readonly Holding[]}) {
  const [mode, setMode] = useState<Mode>('set');
  const {top, other} = valueParts(holdings, mode);
  const parts = top.map(({id, name, value}): Part => ({
    id, name, value, amount: formatPrice(value), color: mode === 'set' ? setColor(id) : rarityColor(id),
    onPress: mode === 'set' ? () => router.push({pathname: '/expansion/[id]', params: {id}}) : undefined,
  }));
  if (other > 0) parts.push({id: 'other', name: mode === 'set' ? 'Other sets' : 'Other', value: other, amount: formatPrice(other), color: chartRest});
  return (
    <Section title="Value by">
      <TogglePills options={modes} value={mode} onChange={setMode} style={styles.pills} />
      <Parts parts={parts} />
    </Section>
  );
}

const styles = StyleSheet.create({
  // The word inside the first pill starts on the margin.
  pills: {marginLeft: -pillPadding},
});

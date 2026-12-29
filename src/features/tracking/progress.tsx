import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Touch } from '@/components/collector-motion';
import { colors, ds } from '@/design';
import { getPokemonCards } from '@/features/collection/catalog-entities';
import { getSetCards, type Card, type Variant } from '@/features/collection/data';
import { useOwnership, type OwnedEntry } from '@/features/collection/ownership';
import { goalFor, useExpansionGoals } from '@/features/expansions/preferences';
import type { Expansion, Goal } from '@/features/expansions/sets';

import type { Entity } from './entities';

/** Owned cards with the variants owned of each. How many copies there are does not matter here. */
export type OwnedCards = ReadonlyMap<string, ReadonlySet<Variant>>;
export type Progress = {count: number; total: number};

function ownedCards(entries: readonly OwnedEntry[]): OwnedCards {
  const owned = new Map<string, Set<Variant>>();
  for (const {cardId, variant} of entries) {
    const known = owned.get(cardId);
    if (known) known.add(variant);
    else owned.set(cardId, new Set([variant]));
  }
  return owned;
}

export function useOwnedCards() {
  const {entries} = useOwnership();
  return useMemo(() => ownedCards(entries), [entries]);
}

function cardProgress(cards: readonly Card[], owned: OwnedCards): Progress {
  return {count: cards.reduce((count, card) => owned.has(card.id) ? count + 1 : count, 0), total: cards.length};
}

export function expansionProgress(expansion: Expansion, goal: Goal, owned: OwnedCards): Progress {
  const cards = getSetCards(expansion.catalogId);
  if (goal === 'Master set' && expansion.variants !== undefined) {
    return {count: cards.reduce((count, card) => {
      const has = owned.get(card.id);
      return has ? count + card.variants.filter((variant) => has.has(variant)).length : count;
    }, 0), total: expansion.variants};
  }
  return {count: cardProgress(cards, owned).count, total: expansion.total};
}

/** The one place that says how far a set, an artist or a Pokémon is. */
export function useProgress() {
  const owned = useOwnedCards();
  const goals = useExpansionGoals();
  return useMemo(() => (entity: Entity): Progress => {
    if (entity.kind === 'set') return expansionProgress(entity.value, goalFor(entity.value, goals), owned);
    return cardProgress(entity.kind === 'artist' ? entity.value.cards : getPokemonCards(entity.value.id), owned);
  }, [goals, owned]);
}

export function isComplete({count, total}: Progress) {
  return total > 0 && count >= total;
}

const ringSize = 24;
const ringStroke = 3;
const ringRadius = (ringSize - ringStroke) / 2;
const ringLength = 2 * Math.PI * ringRadius;
const ring = {cx: ringSize / 2, cy: ringSize / 2, r: ringRadius, fill: 'none', strokeWidth: ringStroke};

/** The page of a set brings its color, everything else keeps the one of the app. */
type Tone = {color?: string};
const trackOf = (color?: string) => color ? `${color}24` : colors.selected;

export function ProgressRing({count, total, color}: Progress & Tone) {
  // One card out of a few hundred would be an invisible sliver, so anything started shows at least 5%.
  const share = count > 0 && total > 0 ? Math.min(1, Math.max(0.05, count / total)) : 0;
  return (
    <Svg width={ringSize} height={ringSize} viewBox={`0 0 ${ringSize} ${ringSize}`}>
      <Circle {...ring} stroke={trackOf(color)} />
      {share > 0 && <Circle {...ring} stroke={color ?? colors.brand} strokeDasharray={[share * ringLength, ringLength]}
        transform={`rotate(-90 ${ringSize / 2} ${ringSize / 2})`} />}
    </Svg>
  );
}

const dialSize = 60;
const dialStroke = 5;
const dialRadius = (dialSize - dialStroke) / 2;
const dialLength = 2 * Math.PI * dialRadius;
const dial = {cx: dialSize / 2, cy: dialSize / 2, r: dialRadius, fill: 'none', strokeWidth: dialStroke};

/** The ring from the lists, large enough to say the percentage. The same on a set, an artist and a Pokémon. */
export function ProgressDial({count, total, color, onPress}: Progress & Tone & {/** Opens the details, where there are any. */ onPress?: () => void}) {
  // Rounding must not call a started one untouched or an unfinished one complete.
  const percentage = count === 0 || total === 0 ? 0 : count >= total ? 100 : Math.max(1, Math.min(99, Math.round(count * 100 / total)));
  const share = percentage === 0 ? 0 : Math.min(1, Math.max(0.04, count / total));
  const content = <>
    <Svg width={dialSize} height={dialSize} viewBox={`0 0 ${dialSize} ${dialSize}`} style={StyleSheet.absoluteFill}>
      <Circle {...dial} stroke={trackOf(color)} />
      {share > 0 && <Circle {...dial} stroke={color ?? colors.brand} strokeLinecap="round" strokeDasharray={[share * dialLength, dialLength]}
        transform={`rotate(-90 ${dialSize / 2} ${dialSize / 2})`} />}
    </Svg>
    <Text allowFontScaling={false} style={styles.percentage}>{percentage}%</Text>
  </>;
  if (!onPress) return <View accessible accessibilityLabel={`${percentage}% complete`} style={styles.dial}>{content}</View>;
  return (
    <Touch accessibilityRole="button" accessibilityLabel={`${percentage}% complete, open your progress`} onPress={onPress} style={styles.dial}>
      {content}
    </Touch>
  );
}

const styles = StyleSheet.create({
  dial: {width: dialSize, height: dialSize, alignItems: 'center', justifyContent: 'center'},
  percentage: {...ds.font.label, color: colors.ink, fontVariant: ['tabular-nums']},
});

import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Touch } from '@/components/collector-motion';
import { Icon } from '@/components/collector-ui';
import { GlassSurface } from '@/components/glass';
import { colors, ds, type } from '@/design';
import { useHistory } from '@/features/collection/ownership';

import { collectionFacts } from './collection-facts';
import type { Holding } from './holdings';
import type { MarketRange } from './market-data';

export const factBubbleHeight = 38;
// Another fact comes with every start of the app, and stays while it runs.
const pick = Math.random();

/** A fact about the collection above its price, on the same glass as the close button of a card. Leads to Statistics. */
export function FactBubble({holdings, range}: {holdings: readonly Holding[]; range: MarketRange}) {
  const {history} = useHistory();
  const {change, text, range: factRange} = useMemo(() => {
    const facts = collectionFacts(holdings, history);
    return facts[Math.floor(pick * facts.length)];
  }, [history, holdings]);
  return (
    <Touch accessibilityRole="link" accessibilityLabel={`${change ? `${change.text} ` : ''}${text}, Statistics`} hitSlop={4} style={styles.touch}
      onPress={() => router.navigate({pathname: '/more/[page]', params: {page: 'statistics', tab: factRange ? 'all' : 'overview', range: (factRange ?? range).key}})}>
      <GlassSurface style={styles.bubble}>
        <Text numberOfLines={1} style={[type.meta, styles.text]}>
          {change && <Text style={{color: change.gain ? colors.positive : colors.negative}}>{change.text} </Text>}{text}
        </Text>
        <Icon name="arrow-up-right" size={ds.icon.sm} color={colors.muted} />
      </GlassSurface>
    </Touch>
  );
}

const styles = StyleSheet.create({
  touch: {alignSelf: 'center', maxWidth: '100%', borderRadius: ds.radius.full},
  bubble: {
    minHeight: factBubbleHeight, flexDirection: 'row', gap: ds.space.xxs,
    paddingLeft: ds.space.lg, paddingRight: ds.space.md,
  },
  text: {flexShrink: 1, color: colors.ink, fontFamily: ds.family.semibold, fontVariant: ['tabular-nums']},
});

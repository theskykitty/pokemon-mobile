import { router } from 'expo-router';
import { useCallback, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { Touch } from '@/components/collector-motion';
import { ActionButton, IconButton } from '@/components/collector-ui';
import { StarFoil } from '@/components/star-foil';
import { TabEntrance } from '@/components/tab-entrance';
import { colors, ds, type } from '@/design';
import { useOwnership } from '@/features/collection/ownership';
import { openPage } from '@/features/more/shared';

import { FactBubble, factBubbleHeight } from './fact-bubble';
import { holdingsFor } from './holdings';
import { MarketChart, portfolioChartHeight } from './market-chart';
import { defaultMarketRange, type MarketRange } from './market-data';
import { useDockClearance, useDockScrollReset } from './navigation';
import { CollectionStrip, MoreSections, NewStrip } from './portfolio-sections';

/** Keeps the bubble close to the header, the rest of the room stays between it and the price. */
const bubbleTop = 8;

export function PortfolioScreen() {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useDockScrollReset('/', useCallback(() => scroll.current?.scrollTo({y: 0, animated: false}), []));
  const dockClearance = useDockClearance();
  const insets = useSafeAreaInsets();
  const {width, height} = useWindowDimensions();
  // Puts the price about a quarter of the way down, on small phones a little higher.
  // There is always room for the bubble above it.
  const priceTop = Math.max(bubbleTop + factBubbleHeight + 18, Math.min(88, height * 0.09));
  const pageTop = Math.max(insets.top, 28) + 8;
  const amountTop = pageTop + 44 + priceTop;
  const {entries, loaded, error, retry} = useOwnership();
  const [range, setRange] = useState<MarketRange>(defaultMarketRange);
  const holdings = useMemo(() => holdingsFor(entries), [entries]);

  return (
    <ScrollView ref={scroll} showsVerticalScrollIndicator={false}
      contentContainerStyle={{paddingTop: pageTop, paddingBottom: dockClearance}}>
      <StarFoil width={width} near={amountTop} height={amountTop + portfolioChartHeight} />
      <TabEntrance order={0} style={styles.header}>
        <Touch accessibilityRole="button" accessibilityLabel="Profile" hitSlop={4} onPress={() => openPage('profile')}><Avatar /></Touch>
        <IconButton name="search" label="Search" onPress={() => router.push('/search')} style={styles.search} />
      </TabEntrance>
      {!loaded ? <Pending error={error} retry={retry} top={priceTop} /> : holdings.length === 0 ? <EmptyCollection /> : <>
        <TabEntrance order={1} style={{marginTop: bubbleTop}}>
          <View style={[styles.bubbleRow, {minHeight: priceTop - bubbleTop}]}><FactBubble holdings={holdings} range={range} /></View>
          <MarketChart positions={holdings} variant="portfolio" range={range} onRangeChange={setRange} />
        </TabEntrance>
        <CollectionStrip entries={entries} />
        <TabEntrance order={7}><NewStrip /></TabEntrance>
        <MoreSections entries={entries} range={range} />
      </>}
    </ScrollView>
  );
}

export function EmptyCollection() {
  return (
    <View style={styles.empty}>
      <Text accessibilityRole="header" style={type.title}>Start your collection</Text>
      <ActionButton icon="search" label="Find a card" onPress={() => router.push('/search')} style={styles.emptyAction} />
    </View>
  );
}

export function Pending({error, retry, top}: {error: string | null; retry: () => Promise<void>; top: number}) {
  if (error) return (
    <View style={styles.empty}>
      <Text accessibilityLiveRegion="polite" style={[type.secondary, styles.emptyText]}>{error}</Text>
      <ActionButton secondary label="Try again" onPress={() => void retry()} style={styles.emptyAction} />
    </View>
  );
  // Reading from the phone usually takes a moment too short to show anything.
  return (
    <Animated.View accessible accessibilityLabel="Loading your collection" entering={FadeIn.delay(140).duration(180)} style={[styles.skeleton, {marginTop: top}]}>
      <View style={[styles.bone, {width: 180, height: 44, borderRadius: ds.radius.medium}]} />
      <View style={[styles.bone, {width: 180, height: 18}]} />
    </Animated.View>
  );
}

const gutter = ds.space.page;

const styles = StyleSheet.create({
  header: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: gutter},
  // The magnifier has 12 points of empty space around it, so its visible edge is on the margin.
  search: {backgroundColor: 'transparent', marginRight: -12},
  bubbleRow: {paddingHorizontal: gutter},
  empty: {alignItems: 'center', gap: ds.space.sm, paddingHorizontal: ds.space.huge, paddingTop: 140},
  emptyText: {textAlign: 'center', color: colors.muted},
  emptyAction: {marginTop: ds.space.md, paddingHorizontal: ds.space.xxl},
  skeleton: {alignItems: 'center', gap: ds.space.md, paddingHorizontal: gutter},
  bone: {borderRadius: ds.radius.small, backgroundColor: colors.surface},
});

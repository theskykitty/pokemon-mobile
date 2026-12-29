import { router, type Href } from 'expo-router';
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { FlatList, StyleSheet, Text } from 'react-native';

import { ActionButton, IconButton } from '@/components/collector-ui';
import { SwitchEntrance, TabEntrance, useSwitchMotion } from '@/components/tab-entrance';
import { TextTabs } from '@/components/text-tabs';
import { colors, ds, type } from '@/design';
import { useOwnership } from '@/features/collection/ownership';
import { useDockClearance, useDockScrollReset } from '@/features/collector/navigation';
import { HeaderIcon, PageHeader } from '@/features/more/MorePage';
import { isUpcoming, openPage } from '@/features/more/shared';

import { EntityRow, type Entity, type EntityKind } from './entities';
import { useTracked, type TrackedEntity } from './tracking';

type Tab = 'all' | EntityKind;

const tabs: readonly {value: Tab; label: string}[] = [
  {value: 'all', label: 'All'}, {value: 'set', label: 'Sets'}, {value: 'pokemon', label: 'Pokémon'}, {value: 'artist', label: 'Artists'},
];

const texts: Record<Tab, {empty: string; more?: {label: string; onPress: () => void}}> = {
  all: {empty: 'Nothing tracked yet.'},
  set: {empty: 'No sets tracked yet.', more: {label: 'Track more sets',
    // Sets are a main page, so only this way they get a back arrow.
    onPress: () => router.navigate({pathname: '/expansions', params: {from: 'tracking'}})}},
  pokemon: {empty: 'No Pokémon tracked yet.', more: {label: 'Track more Pokémon',
    onPress: () => openPage('pokedex')}},
  artist: {empty: 'No artists tracked yet.', more: {label: 'Track more artists',
    onPress: () => openPage('artists')}},
};

/** Spreads the rows of a switched tab further apart than the sections of a page, as on Portfolio. */
const cascade = 1.6;

const open = (href: Href) => router.push(href);

function describe(entity: Entity) {
  if (entity.kind === 'set') return entity.value.year ? String(entity.value.year) : undefined;
  return entity.kind === 'artist' ? 'Artist' : 'Pokémon';
}

export function TrackingScreen() {
  const list = useRef<FlatList<TrackedEntity>>(null);
  useDockScrollReset('/tracking', useCallback(() => list.current?.scrollToOffset({offset: 0, animated: false}), []));
  const dockClearance = useDockClearance();
  const {loaded: collectionLoaded, error} = useOwnership();
  const {tracked, loaded} = useTracked();
  const [tab, setTab] = useState<Tab>('all');
  const shown = useMemo(() => tab === 'all' ? tracked : tracked.filter(({entity}) => entity.kind === tab), [tab, tracked]);
  const {empty, more} = texts[tab];
  const {progress: switched, hide} = useSwitchMotion(tab);
  const switchTab = (next: Tab) => {
    if (next === tab) return;
    hide();
    setTab(next);
  };
  const entrance = (order: number, children: ReactNode) => <TabEntrance order={2 + order}>
    <SwitchEntrance progress={switched}><TabEntrance order={order * cascade}>{children}</TabEntrance></SwitchEntrance>
  </TabEntrance>;
  const ready = loaded && (collectionLoaded || error !== null);
  return (
    <FlatList ref={list} data={ready ? shown : []} keyExtractor={({entity}) => entity.key} showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.content, {paddingBottom: dockClearance}]}
      ListHeaderComponent={<>
        <TabEntrance order={0}>
          <PageHeader title="Tracking" upcoming={isUpcoming('tracking')} action={<HeaderIcon>
            <IconButton name="heart" label="Open wishlist" iconSize={ds.icon.xl} style={styles.wishlist} onPress={() => openPage('wishlist')} />
          </HeaderIcon>} />
        </TabEntrance>
        <TabEntrance order={1} style={styles.tabs}><TextTabs options={tabs} value={tab} onChange={switchTab} /></TabEntrance>
      </>}
      ListEmptyComponent={ready ? entrance(0, <Text style={styles.empty}>{empty}</Text>) : undefined}
      renderItem={({item: {entity, progress}, index}) => entrance(index,
        <EntityRow entity={entity} meta={describe(entity)} count={progress.count} total={progress.total} onPress={open} />)}
      ListFooterComponent={ready && more ? entrance(Math.max(1, shown.length),
        <ActionButton secondary icon="plus" label={more.label} onPress={more.onPress} style={styles.more} />) : undefined}
    />
  );
}

const styles = StyleSheet.create({
  content: {paddingTop: ds.space.md, paddingHorizontal: ds.space.page},
  wishlist: {backgroundColor: 'transparent'},
  tabs: {marginTop: ds.space.md, marginBottom: ds.space.xs},
  empty: {...type.secondary, color: colors.muted, textAlign: 'center', paddingVertical: ds.space.lg},
  more: {alignSelf: 'center', marginTop: ds.space.lg, paddingLeft: ds.space.lg, paddingRight: ds.space.xl},
});

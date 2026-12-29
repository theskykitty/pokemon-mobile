import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useMemo, useRef } from 'react';
import { FlatList, Keyboard, StyleSheet, Text, View } from 'react-native';

import { TabEntrance } from '@/components/tab-entrance';
import { colors, ds, type } from '@/design';
import { useOwnership } from '@/features/collection/ownership';
import { CollectorTitle, useDockClearance, useDockScrollReset } from '@/features/collector/navigation';
import { TitleSearch } from '@/features/collector/title-search';
import { SearchPageHeader } from '@/features/more/MorePage';
import { entities, entityDetail, EntityRow, type Entity } from '@/features/tracking/entities';
import { useEntitySearch } from '@/features/tracking/entity-search';
import { useProgress } from '@/features/tracking/progress';

/** Sets of one era together, the era of the newest set first. Keeps the order of sets inside an era. */
function byEra(rows: readonly Entity[]) {
  const eras = new Map<string, Entity[]>();
  for (const row of rows) {
    if (row.kind !== 'set') continue;
    const group = eras.get(row.value.era);
    if (group) group.push(row);
    else eras.set(row.value.era, [row]);
  }
  return {sets: [...eras.values()].flat(), firsts: new Map([...eras].map(([era, group]) => [group[0].key, {era, count: group.length}]))};
}

function openSet(href: Href) {
  Keyboard.dismiss();
  router.navigate(href);
}

export function ExpansionsScreen() {
  const list = useRef<FlatList<Entity>>(null);
  useDockScrollReset('/expansions', useCallback(() => list.current?.scrollToOffset({offset: 0, animated: false}), []));
  const {from} = useLocalSearchParams<{from?: string}>();
  const dockClearance = useDockClearance();
  const {loaded} = useOwnership();
  const progressOf = useProgress();
  const {rows, query, setQuery, narrowed, onScroll} = useEntitySearch('set', list);
  const {sets, firsts} = useMemo(() => byEra(rows), [rows]);
  const started = entities.set.filter((entity) => progressOf(entity).count > 0).length;
  const header = {title: 'Sets', label: 'Search sets', query, onChangeQuery: setQuery};

  return (
    <FlatList ref={list} data={sets} keyExtractor={({key}) => key} showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" scrollEventThrottle={32} onScroll={onScroll}
      contentContainerStyle={[styles.expansionList, {paddingBottom: dockClearance}]}
      ListHeaderComponent={<>
        <TabEntrance order={0}>
          {from === 'tracking' ? <View style={styles.pageHeader}><SearchPageHeader {...header} /></View> : <SetsHeader {...header} />}
        </TabEntrance>
        {!narrowed && <TabEntrance order={1}>
          <Text style={styles.listSummary}>{loaded ? `${started} of ${entities.set.length} sets started` : ' '}</Text>
        </TabEntrance>}
      </>}
      ListEmptyComponent={<Text accessibilityLiveRegion="polite" style={styles.noMatches}>No matches.</Text>}
      renderItem={({item, index}) => {
        const {count, total} = progressOf(item);
        const first = firsts.get(item.key);
        return <TabEntrance order={2 + index}>
          {first && <View style={[styles.era, index > 0 && styles.nextEra]}>
            <Text accessibilityRole="header" style={styles.eraName}>{first.era}</Text>
            <Text style={styles.eraCount}>{first.count} {first.count === 1 ? 'set' : 'sets'}</Text>
          </View>}
          <EntityRow entity={item} meta={entityDetail(item)} count={count} total={total} color={colors.muted} onPress={openSet} />
        </TabEntrance>;
      }} />
  );
}

/** The same header as on Collection. */
function SetsHeader({title, ...search}: {title: string; label: string; query: string; onChangeQuery: (query: string) => void}) {
  return (
    <View style={styles.listHeader}>
      <TitleSearch {...search} atEdge><CollectorTitle>{title}</CollectorTitle></TitleSearch>
    </View>
  );
}

const styles = StyleSheet.create({
  listSummary: { ...ds.font.secondary, color: colors.muted, marginBottom: ds.space.xs, fontVariant: ['tabular-nums'] },
  expansionList: { paddingTop: ds.space.xxs, paddingHorizontal: ds.space.page },
  // Heights and margins of the Collection header, so titles stay level.
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: ds.size.button, marginVertical: ds.space.sm },
  era: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: ds.space.md, marginTop: ds.space.lg, marginBottom: ds.space.xs },
  nextEra: { marginTop: ds.space.huge },
  eraName: { ...ds.font.heading, flexShrink: 1, color: colors.ink },
  eraCount: { ...type.secondary, color: colors.muted, fontVariant: ['tabular-nums'] },
  noMatches: { ...type.secondary, color: colors.muted, textAlign: 'center', paddingVertical: ds.space.lg },
  pageHeader: { marginTop: ds.space.sm, marginBottom: ds.space.md },
});

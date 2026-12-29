import { router, useLocalSearchParams } from 'expo-router';
import { startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { Touch } from '@/components/collector-motion';
import { Icon } from '@/components/collector-ui';
import { RangePicker } from '@/components/range-picker';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { TabEntrance, useIsActiveTab } from '@/components/tab-entrance';
import { TextTabs } from '@/components/text-tabs';
import { colors, ds, type } from '@/design';
import { useHistory, useOwnership } from '@/features/collection/ownership';
import { holdingsFor } from '@/features/collector/holdings';
import { defaultMarketRange, marketRanges } from '@/features/collector/market-data';
import { useDockClearance, useDockScrollReset } from '@/features/collector/navigation';
import { EmptyCollection, Pending } from '@/features/collector/portfolio';

import { Activity } from './Activity';
import { CardStats } from './CardStats';
import { HistoryRow, useHistoryList, type HistoryItem } from './HistoryList';
import { MostValuable } from './MostValuable';
import { ListEntrance, moverFilters, MoverRow, moversFor, rankMovers, type Mover, type MoverFilter } from './movers';
import { Profit } from './Profit';
import { lotsOf } from './timeline';
import { ValueBy } from './ValueBy';

const path = '/more/statistics';
const views = [
  {value: 'overview', label: 'Overview'},
  {value: 'cards', label: 'Cards'},
  {value: 'market', label: 'Market'},
  {value: 'history', label: 'History'},
] as const;
const shortList = 10;
// These rows stay loaded for good, so only they can play an entrance and never repeat it while scrolling.
const keptRows = 18;

export function StatisticsPage({header}: {header: ReactElement}) {
  const list = useRef<FlatList<Mover | HistoryItem>>(null);
  const dockClearance = useDockClearance();
  const {entries, loaded, error, retry} = useOwnership();
  const {history} = useHistory();
  // The address holds the choice, so the homepage can open the page with its own one.
  const params = useLocalSearchParams<{tab?: string; range?: string}>();
  const chosen = moverFilters.find(({value}) => value === params.tab)?.value;
  const view = chosen ? 'market' : params.tab === 'history' || params.tab === 'cards' ? params.tab : 'overview';
  const market = view === 'market';
  const changes = useHistoryList(view === 'history');
  const filter: MoverFilter = chosen ?? 'all';
  const range = marketRanges.find(({key}) => key === params.range) ?? defaultMarketRange;
  const [expanded, setExpanded] = useState<MoverFilter | null>(null);

  const toStart = useCallback(() => {
    setExpanded(null);
    list.current?.scrollToOffset({offset: 0, animated: false});
  }, []);
  useDockScrollReset(path, toStart);
  // The page stays loaded behind the other tabs, the next visit starts from the top again.
  const active = useIsActiveTab(path);
  const [wasActive, setWasActive] = useState(active);
  if (wasActive !== active) {
    setWasActive(active);
    if (!active) setExpanded(null);
  }
  const [opened, setOpened] = useState(Date.now);
  useEffect(() => {
    // The app can stay open for days, the charts have to end today on every visit.
    if (active) startTransition(() => setOpened(Date.now()));
  }, [active]);
  useLayoutEffect(() => {
    if (!active) list.current?.scrollToOffset({offset: 0, animated: false});
  }, [active]);

  const holdings = useMemo(() => holdingsFor(entries), [entries]);
  const movers = useMemo(() => market ? moversFor(holdings, range) : [], [holdings, market, range]);
  const ranked = useMemo(() => rankMovers(movers, filter), [filter, movers]);
  const all = expanded === filter;
  const shown = useMemo(() => all ? ranked : ranked.slice(0, shortList), [all, ranked]);
  const lots = useMemo(() => history ? lotsOf(history) : [], [history]);
  // A copy added from a card opened above this page is newer than the visit.
  const now = Math.max(opened, history?.changes.at(-1)?.time ?? 0);
  const key = `${filter} ${range.key}`;
  const ready = loaded && holdings.length > 0;

  return (
    <FlatList ref={list} data={view === 'history' ? changes.items : ready && market ? shown : []}
      keyExtractor={(item) => 'holding' in item ? item.holding.card.id : item.key} style={styles.list}
      showsVerticalScrollIndicator={false} initialNumToRender={keptRows} maxToRenderPerBatch={8} windowSize={7}
      contentContainerStyle={[styles.content, {paddingBottom: dockClearance}]}
      ListHeaderComponent={<>
        <TabEntrance order={0}>{header}</TabEntrance>
        {/* The tabs stay in an empty collection, so a last card removed by mistake can return from History. */}
        {loaded && <TabEntrance order={1} style={styles.views}>
          <SegmentedTabs options={views} value={view}
            onChange={(next) => router.setParams({tab: next === 'market' ? 'all' : next})} />
        </TabEntrance>}
        {view === 'history' && loaded ? null : !ready ? <View style={styles.wide}>
          {loaded ? <EmptyCollection /> : <Pending error={error} retry={retry} top={36} />}
        </View> : <>
          {market && <ListEntrance list="market" order={0}>
            <RangePicker value={range} onChange={(next) => router.setParams({range: next.key})} />
            <View style={styles.tabs}>
              <TextTabs options={moverFilters} value={filter} onChange={(tab) => router.setParams({tab})} />
            </View>
          </ListEntrance>}
        </>}
      </>}
      renderItem={({item, index}) => {
        if (!('holding' in item)) {
          const row = <HistoryRow item={item} onToggle={changes.toggle} />;
          return index < keptRows ? <ListEntrance list="history" order={index}>{row}</ListEntrance> : row;
        }
        const row = <MoverRow mover={item} />;
        return index < keptRows ? <ListEntrance list={key} order={index < shortList ? index : index - shortList}>{row}</ListEntrance> : row;
      }}
      ListFooterComponent={view === 'history' ? changes.items.length === 0 && changes.empty
        ? <ListEntrance list="history" order={0}><Text style={styles.none}>{changes.empty}</Text></ListEntrance> : undefined
        : !ready ? undefined : market ? <>
        {ranked.length === 0 && <ListEntrance list={key} order={0}><Text style={styles.none}>No {filter}</Text></ListEntrance>}
        {ranked.length > shown.length && <ListEntrance list={key} order={shown.length}>
          <Touch accessibilityRole="button" onPress={() => setExpanded(filter)} style={styles.more}>
            <Text style={type.row}>Show all</Text>
            <Icon name="chevron-down" size={ds.icon.md} color={colors.muted} />
          </Touch>
        </ListEntrance>}
        <TabEntrance order={8}><MostValuable holdings={holdings} /></TabEntrance>
      </> : view === 'cards' ? <CardStats holdings={holdings} entries={entries} /> : <>
        <ListEntrance list="overview" order={0}><Profit entries={entries} history={history} lots={lots} now={now} /></ListEntrance>
        <ListEntrance list="overview" order={1}>
          {history && <Activity lots={lots} startedAt={history.startedAt} now={now} />}
        </ListEntrance>
        <ListEntrance list="overview" order={2}><ValueBy holdings={holdings} /></ListEntrance>
      </>}
    />
  );
}

const gutter = ds.space.page;

const styles = StyleSheet.create({
  list: {flex: 1, alignSelf: 'center', width: '100%', maxWidth: 600, backgroundColor: colors.background},
  content: {paddingHorizontal: gutter, paddingTop: ds.space.md},
  // The homepage states bring their own margin.
  wide: {marginHorizontal: -gutter},
  views: {marginTop: ds.space.md, marginBottom: ds.space.xs},
  tabs: {marginTop: ds.space.xxs, marginBottom: ds.space.hair},
  none: {...type.secondary, color: colors.muted, textAlign: 'center', paddingVertical: ds.space.xl},
  more: {minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
});

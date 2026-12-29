import { router, type Href } from 'expo-router';
import { useCallback, useDeferredValue, useMemo, useRef, useState } from 'react';
import { FlatList, Keyboard, StyleSheet, Text, View } from 'react-native';

import { Touch } from '@/components/collector-motion';
import { Icon, IconButton } from '@/components/collector-ui';
import { FilterSheet } from '@/components/filter-sheet';
import { KeptList, useKeptState } from '@/components/page-stack';
import { fadeMotion, TabEntrance, useSwitchMotion } from '@/components/tab-entrance';
import { TextTabs } from '@/components/text-tabs';
import { UpcomingBadge } from '@/components/upcoming-badge';
import { colors, ds, type } from '@/design';
import { getSetCards, variantLabels, variants, type Card, type Variant } from '@/features/collection/data';
import { useOwnership } from '@/features/collection/ownership';
import { glass } from '@/features/collector/detail-glass';
import { marketValue } from '@/features/collector/market-data';
import { useDockClearance } from '@/features/collector/navigation';
import { TitleSearch } from '@/features/collector/title-search';
import { wholePrice } from '@/features/statistics/change-text';
import { setColor } from '@/features/statistics/chart-colors';
import { setEntity } from '@/features/tracking/entities';
import { expansionProgress, ProgressDial, useOwnedCards } from '@/features/tracking/progress';
import { useTrackControl } from '@/features/tracking/tracking';

import { SetCardRow, SetCardTile } from './set-cards';
import { cardNumber, defaultFilters, type Expansion, type Filters, type Goal } from './sets';
import { SetLogo, SetPage, SetToolbar } from './set-top';
import { useQuickAdd, variantToAdd } from './use-quick-add';

type Tab = 'All' | 'Missing';

const collectorNumberOrder = new Intl.Collator('en', {numeric: true});
const noCards: ReadonlySet<string> = new Set();
const sorts = [{value: 'number', label: 'Card number'}, {value: 'name', label: 'Name'}, {value: 'price', label: 'Price'}] as const;
const ownerships = [{value: 'Owned', label: 'Owned'}, {value: 'Missing', label: 'Missing'}] as const;

function GridRowGap() {
  return <View style={styles.gridRowGap} />;
}

export function ExpansionDetail({expansion, goal, onBack}: {
  expansion: Expansion; goal: Goal; onBack: () => void;
}) {
  const scroll = useRef<FlatList<Card[]>>(null);
  const dockClearance = useDockClearance();
  const track = useTrackControl(setEntity(expansion));
  const owned = useOwnedCards();
  const {entries} = useOwnership();
  const [query, setQuery] = useKeptState('query', '');
  const [listView, setListView] = useKeptState('list', false);
  const [filters, setFilters] = useKeptState('filters', defaultFilters);
  const [filterOpen, setFilterOpen] = useState(false);
  /** Cards added on the Missing tab stay until it changes, so the rows never jump under a finger. */
  const [kept, setKept] = useState(noCards);
  const setCards = useMemo(() => getSetCards(expansion.catalogId), [expansion.catalogId]);
  const quantities = useMemo(() => {
    const counts = new Map<string, number>();
    for (const {cardId, quantity} of entries) counts.set(cardId, (counts.get(cardId) ?? 0) + quantity);
    return counts;
  }, [entries]);
  const progress = expansionProgress(expansion, goal, owned);
  const {whole, yours} = useMemo(() => {
    const worth = {whole: 0, yours: 0};
    for (const card of setCards) {
      const price = marketValue(card);
      worth.whole += price;
      worth.yours += price * (quantities.get(card.id) ?? 0);
    }
    return worth;
  }, [setCards, quantities]);

  // The sheet answers at once, the cards behind it catch up without slowing its motion.
  const shown = useDeferredValue(filters);
  const search = useDeferredValue(query.trim().toLowerCase());
  const add = useQuickAdd();

  const isOwned = useCallback((card: Card) => {
    if (shown.variant) return owned.get(card.id)?.has(shown.variant) === true;
    if (goal === 'Complete set') return owned.has(card.id);
    return card.variants.every((variant) => owned.get(card.id)?.has(variant));
  }, [shown.variant, goal, owned]);

  const orderedCards = useMemo(() => {
    const indexed = setCards.map((card) => ({card, number: cardNumber(card.number), name: card.name.toLowerCase(), price: marketValue(card)}));
    return indexed.sort((a, b) => (shown.sort === 'name' ? a.card.name.localeCompare(b.card.name)
      : shown.sort === 'price' ? b.price - a.price : 0) || collectorNumberOrder.compare(a.number, b.number));
  }, [setCards, shown.sort]);

  const visibleCards = useMemo(() => orderedCards.flatMap(({card, name, number}) => {
    if (search && !name.includes(search) && !card.number.toLowerCase().includes(search) &&
        !String(Number(number)).startsWith(search)) return [];
    if (shown.variant && !card.variants.includes(shown.variant)) return [];
    if (shown.rarity && card.rarity !== shown.rarity) return [];
    if (shown.ownership === 'Owned' && !isOwned(card)) return [];
    if (shown.ownership === 'Missing' && isOwned(card) && !kept.has(card.id)) return [];
    return [card];
  }), [orderedCards, search, shown, isOwned, kept]);
  const columns = listView ? 1 : 3;
  const rows = useMemo(() => {
    const result: Card[][] = [];
    for (let start = 0; start < visibleCards.length; start += columns) result.push(visibleCards.slice(start, start + columns));
    return result;
  }, [visibleCards, columns]);

  const {variantOptions, rarityOptions} = useMemo(() => ({
    variantOptions: variants.filter((variant) => setCards.some((card) => card.variants.includes(variant)))
      .map((variant) => ({value: variant, label: variantLabels[variant]})),
    rarityOptions: [...new Set(setCards.flatMap(({rarity}) => rarity && rarity !== 'None' ? [rarity] : []))]
      .map((rarity) => ({value: rarity, label: rarity})),
  }), [setCards]);
  const filtered = filters.variant !== undefined || filters.rarity !== undefined || filters.ownership === 'Owned';
  const tab: Tab = filters.ownership === 'Missing' ? 'Missing' : 'All';
  const {progress: fade, hide} = useSwitchMotion(tab, fadeMotion, filters !== shown);

  function changeFilters(change: Partial<Filters>) {
    setKept(noCards);
    setFilters((current) => ({...current, ...change}));
  }

  function openInsights() {
    Keyboard.dismiss();
    router.push(`/expansion/insights/${expansion.catalogId}` as Href);
  }

  function switchTab(next: Tab) {
    if (next === tab && filters.ownership !== 'Owned') return;
    if (next !== tab) hide();
    changeFilters({ownership: next === 'Missing' ? 'Missing' : undefined});
  }

  const openCard = useCallback((id: string) => {
    router.push({pathname: '/card/[id]', params: {id, set: expansion.catalogId}});
  }, [expansion.catalogId]);

  function quickAdd(card: Card) {
    setKept((current) => new Set(current).add(card.id));
    add(card, shown.variant ?? variantToAdd(card, goal, owned.get(card.id)));
  }

  const info: [string, string | number | undefined][] = [
    ['Released', expansion.date],
    ['Series', expansion.era],
    ['Set code', expansion.code],
    ['Printed cards', expansion.printed],
    ['Secret rares', expansion.secret],
    ['All variants', expansion.variants],
    ['Additional cards', expansion.additional],
  ];

  return (
    <View style={styles.screen}>
      <SetPage expansion={expansion}>
      <KeptList listRef={scroll}
        data={rows}
        keyExtractor={(row, index) => listView ? row[0].id : `row-${index}`}
        contentContainerStyle={[styles.content, {paddingBottom: Math.max(24, dockClearance)}]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        initialNumToRender={listView ? 8 : 4}
        maxToRenderPerBatch={listView ? 8 : 4}
        windowSize={5}
        renderItem={({item: row, index}) => (
          <TabEntrance order={3 + index} fade={fade} style={listView ? undefined : styles.grid}>
            {row.map((card) => {
              const has = isOwned(card);
              const faded = tab === 'All' && !has;
              return listView
                ? <SetCardRow key={card.id} card={card} quantity={quantities.get(card.id) ?? 0} faded={faded}
                    onOpen={openCard} onAdd={quickAdd} />
                : <SetCardTile key={card.id} card={card} owned={has} faded={faded} onOpen={openCard} />;
            })}
            {Array.from({length: columns - row.length}, (_, empty) => <View key={empty} style={styles.flex} />)}
          </TabEntrance>
        )}
        ItemSeparatorComponent={listView ? undefined : GridRowGap}
        ListEmptyComponent={setCards.length ? <TabEntrance order={3} fade={fade}>
          <Text style={styles.empty}>{tab === 'Missing' && progress.count >= progress.total ? 'Nothing missing.' : 'No matches.'}</Text>
        </TabEntrance> : undefined}
        ListHeaderComponent={<>
          <SetToolbar expansion={expansion} onBack={onBack} track={track} />
          <TabEntrance order={0}>
            <SetLogo expansion={expansion} />
            {setCards.length > 0 && <Touch accessibilityRole="button" hitSlop={ds.space.sm} onPress={openInsights} style={styles.insights}>
              <Icon name="info" size={ds.icon.sm} />
              <Text style={type.secondary}>Insights</Text>
              <UpcomingBadge />
            </Touch>}
          </TabEntrance>
          <TabEntrance order={1}>
            {/* The ring stays in the middle of the page, however long the prices beside it are. */}
            <View style={styles.summary}>
              <Worth label="Your cards" value={yours} />
              <ProgressDial {...progress} color={setColor(expansion.catalogId)} onPress={openInsights} />
              <Worth label="Whole set" value={whole} />
            </View>
            <Text style={styles.count}>{progress.count} of {progress.total} {goal === 'Master set' ? 'variants' : 'cards'}</Text>
          </TabEntrance>
          {setCards.length > 0 && <TabEntrance order={2} style={styles.tools}>
            <TitleSearch label="Search cards" query={query} onChangeQuery={setQuery}>
              <TextTabs options={[{value: 'All', label: filters.ownership === 'Owned' ? 'Owned' : 'All cards'}, {value: 'Missing', label: 'Missing'}]}
                value={tab} onChange={switchTab} />
            </TitleSearch>
            <View style={styles.toolIcons}>
              <View>
                <IconButton name="filter" label={filtered ? 'Sort and filter cards, filter applied' : 'Sort and filter cards'}
                  iconSize={ds.icon.xl} style={styles.toolIcon} onPress={() => { Keyboard.dismiss(); setFilterOpen(true); }} />
                {filtered && <View pointerEvents="none" style={styles.dot} />}
              </View>
              <IconButton name={listView ? 'grid' : 'list'} label={listView ? 'Switch to grid view' : 'Switch to list view'}
                iconSize={ds.icon.xl} style={styles.toolIcon} onPress={() => setListView((value) => !value)} />
            </View>
          </TabEntrance>}
        </>}
        ListFooterComponent={<View style={styles.info}>
          <Text accessibilityRole="header" style={type.section}>Set information</Text>
          {info.map(([label, value]) => value === undefined ? null : (
            <View key={label} style={styles.between}>
              <Text style={styles.infoLabel}>{label}</Text>
              <Text style={type.secondary}>{value}</Text>
            </View>
          ))}
        </View>}
      />
      </SetPage>

      <FilterSheet visible={filterOpen} onClose={() => setFilterOpen(false)}
        sort={{options: sorts, value: filters.sort, onChange: (value) => changeFilters({sort: value as Filters['sort']})}}
        filters={[
          {key: 'ownership', label: 'Collection', icon: 'collection', options: ownerships, value: filters.ownership,
            onChange: (value) => changeFilters({ownership: value as Filters['ownership']})},
          {key: 'variant', label: 'Variant', icon: 'star', options: variantOptions, value: filters.variant,
            onChange: (value) => changeFilters({variant: value as Variant | undefined})},
          {key: 'rarity', label: 'Rarity', icon: 'tag', options: rarityOptions, value: filters.rarity,
            onChange: (rarity) => changeFilters({rarity})},
        ]} />
    </View>
  );
}

function Worth({label, value}: {label: string; value: number}) {
  return (
    <View accessible accessibilityLabel={`${label}, ${wholePrice(value)}`} style={styles.worth}>
      <Text numberOfLines={1} style={type.meta}>{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[type.section, styles.numbers]}>{wholePrice(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1},
  flex: {flex: 1, minWidth: 0},
  between: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: ds.space.lg},
  content: {paddingHorizontal: ds.space.page},
  count: {...type.secondary, color: colors.muted, textAlign: 'center', marginTop: ds.space.lg, fontVariant: ['tabular-nums']},
  summary: {flexDirection: 'row', alignItems: 'center', gap: ds.space.md, marginTop: ds.space.xxxl},
  worth: {flex: 1, minWidth: 0, alignItems: 'center', gap: ds.space.hair},
  numbers: {fontVariant: ['tabular-nums']},
  // Belongs to the logo above it, so it keeps away from the ring. The glass is a little gray, white would be lost on the page.
  insights: {
    alignSelf: 'center', minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: ds.space.xs, paddingHorizontal: ds.space.md,
    borderRadius: ds.radius.full, ...glass, backgroundColor: `${colors.surface}CC`,
  },
  tools: {flexDirection: 'row', alignItems: 'center', marginTop: ds.space.lg, marginBottom: ds.space.lg},
  // The icons end on the page margin, their touch areas reach past it.
  toolIcons: {flexDirection: 'row', alignItems: 'center', marginRight: -11},
  toolIcon: {backgroundColor: 'transparent'},
  dot: {
    position: 'absolute', top: 7, right: 9, width: 11, height: 11, borderRadius: ds.radius.full,
    borderWidth: 2, borderColor: colors.canvas, backgroundColor: colors.brand,
  },
  empty: {...type.secondary, color: colors.muted, textAlign: 'center', paddingVertical: ds.space.lg},
  grid: {flexDirection: 'row', gap: ds.space.md},
  gridRowGap: {height: 20},
  info: {gap: ds.space.md, marginTop: ds.space.huge},
  infoLabel: {...type.secondary, color: colors.muted},
});

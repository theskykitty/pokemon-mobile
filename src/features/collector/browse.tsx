import { router } from 'expo-router';
import { useCallback, useDeferredValue, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { ActionButton } from '@/components/collector-ui';
import { FilterSheet, type FilterOption } from '@/components/filter-sheet';
import { TabEntrance } from '@/components/tab-entrance';
import { colors, ds, type } from '@/design';
import { conditions, formatPrice, variantLabels, variants, type Card, type Condition, type Variant } from '@/features/collection/data';
import { useOwnership, type OwnedEntry } from '@/features/collection/ownership';

import { CollectionEditor } from './collection-editor';
import { CollectionGridItem } from './collection-grid-item';
import { CollectionHeader } from './collection-header';
import { allCards, CollectionTabs } from './collection-tabs';
import { ConditionBadge } from './condition-badge';
import { hasRule, isInCollection, useCustomCollections, type CustomCollection } from './custom-collections';
import { collectionValue, holdingsFor, holdingValue, type Holding } from './holdings';
import { useDockClearance, useDockScrollReset } from './navigation';
import { CopyPanel } from './ownership-form';

type Sort = 'recent' | 'value' | 'name';
type Filter = { sort: Sort; condition?: Condition; variant?: Variant };

const gutter = ds.space.page;
/** Smallest space between two cards, a stack behind the lower one included. */
const cardGap = ds.space.cards;
const defaultFilter: Filter = {sort: 'recent'};
const sorts: readonly FilterOption<Sort>[] = [
  {value: 'recent', label: 'Recently added'}, {value: 'value', label: 'Value'}, {value: 'name', label: 'Name'},
];
const conditionOptions: readonly FilterOption<Condition>[] = conditions.map((condition) => ({
  value: condition, label: condition,
  mark: <View style={{width: 38, alignItems: 'center'}}><ConditionBadge condition={condition} /></View>,
}));
const noCopies: readonly OwnedEntry[] = [];

function copiesByCard(entries: readonly OwnedEntry[]) {
  const copies = new Map<string, OwnedEntry[]>();
  for (const entry of entries) {
    const known = copies.get(entry.cardId);
    if (known) known.push(entry);
    else copies.set(entry.cardId, [entry]);
  }
  return copies;
}

function openCard(card: Card) {
  router.push({ pathname: '/card/[id]', params: {id: card.id} });
}

function LoadingCollection({ error, retry }: { error: string | null; retry: () => Promise<void> }) {
  return error ? (
    <View style={styles.message}>
      <Text accessibilityLiveRegion="polite" style={type.secondary}>{error}</Text>
      <ActionButton label="Try again" secondary onPress={() => void retry()} />
    </View>
  ) : <ActivityIndicator accessibilityLabel="Loading your collection" size="small" color={colors.muted} />;
}

export function CollectionScreen() {
  const scroll = useRef<FlatList<Holding>>(null);
  useDockScrollReset('/collection', useCallback(() => scroll.current?.scrollToOffset({offset: 0, animated: false}), []));
  const dockClearance = useDockClearance();
  const { entries, loaded, error, retry } = useOwnership();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState(defaultFilter);
  // The sheet answers at once, the list behind it catches up without slowing its motion.
  const shown = useDeferredValue(filter);
  const [filterOpen, setFilterOpen] = useState(false);
  const [managed, setManaged] = useState<Card>();
  const [managing, setManaging] = useState(false);
  const {collections, loaded: collectionsLoaded, save, remove} = useCustomCollections();
  const [tab, setTab] = useState(allCards);
  const [editor, setEditor] = useState<{key: number; collection?: CustomCollection; start?: 'cards'}>();
  const [editing, setEditing] = useState(false);
  const active = collections.find(({id}) => id === tab);
  const owned = useMemo(() => holdingsFor(entries), [entries]);
  const ownedCards = useMemo(() => owned.map(({card}) => card), [owned]);
  /** What the open tab holds, before search and filters. */
  const holdings = useMemo(() => active ? owned.filter(({card}) => isInCollection(card, active)) : owned, [active, owned]);
  const copies = useMemo(() => copiesByCard(entries), [entries]);
  const cleanQuery = query.trim().toLocaleLowerCase().replace(/['’]/g, '');
  const isFiltered = filter.condition !== undefined || filter.variant !== undefined;
  const rows = useMemo(() => {
    const matching = entries.filter((entry) =>
      (!shown.condition || shown.condition === entry.condition) && (!shown.variant || shown.variant === entry.variant));
    // Entries are stored oldest first, so reversing them puts the latest additions on top.
    const found = holdingsFor(matching.reverse()).filter(({ card }) => (!active || isInCollection(card, active)) &&
      `${card.name} ${card.set} ${card.number} ${card.rarity}`.toLocaleLowerCase().replace(/['’]/g, '').includes(cleanQuery));
    if (shown.sort === 'value') found.sort((a, b) => holdingValue(b) - holdingValue(a));
    if (shown.sort === 'name') found.sort((a, b) => a.card.name.localeCompare(b.card.name));
    return found;
  }, [active, cleanQuery, entries, shown]);
  const narrowed = cleanQuery.length > 0 || shown.condition !== undefined || shown.variant !== undefined;
  const total = `${holdings.length} ${holdings.length === 1 ? 'card' : 'cards'}`;
  const summary = `${narrowed ? `${rows.length} of ${total}` : total} · ${formatPrice(collectionValue(narrowed ? rows : holdings))}`;
  const cardWidth = Math.floor((useWindowDimensions().width - gutter * 2 - cardGap) / 2);

  const manageCopies = useCallback((card: Card) => {
    Keyboard.dismiss();
    setManaged(card);
    setManaging(true);
  }, []);
  const closeCopies = useCallback(() => setManaging(false), []);
  const clearEditor = useCallback(() => setEditor(undefined), []);
  const clearCopies = useCallback(() => setManaged(undefined), []);

  const variantOptions = variants
    .filter((variant) => variant === 'Normal' || variant === 'Holofoil' || variant === filter.variant || entries.some((entry) => entry.variant === variant))
    .map((variant) => ({value: variant, label: variantLabels[variant]}));

  function openEditor(collection?: CustomCollection, start?: 'cards') {
    Keyboard.dismiss();
    setEditor((current) => ({key: (current?.key ?? 0) + 1, collection, start}));
    setEditing(true);
  }

  function showFilters() {
    Keyboard.dismiss();
    setFilterOpen(true);
  }

  return (
    <>
      <FlatList ref={scroll} data={loaded ? rows : []} numColumns={2} keyExtractor={({card}) => card.id}
        showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        initialNumToRender={6} windowSize={7} columnWrapperStyle={styles.columns}
        contentContainerStyle={[styles.screen, {paddingBottom: dockClearance}]}
        renderItem={({item: {card}, index}) => (
          <TabEntrance order={2 + Math.floor(index / 2)}>
            <CollectionGridItem card={card} copies={copies.get(card.id) ?? noCopies} width={cardWidth}
              onOpen={openCard} onManage={manageCopies} />
          </TabEntrance>
        )}
        ListHeaderComponent={<View style={styles.top}>
          <TabEntrance order={0}>
            <CollectionHeader tools={loaded && owned.length > 0} query={query} onChangeQuery={setQuery}
              filtered={isFiltered} onOpenFilters={showFilters} />
          </TabEntrance>
          {!loaded && <LoadingCollection error={error} retry={retry} />}
          {loaded && owned.length > 0 && <TabEntrance order={1} style={styles.collectionSummary}>
            <Text accessibilityLiveRegion="polite" style={[type.secondary, styles.summaryText]}>{summary}</Text>
            <View style={styles.tabs}>
              {collectionsLoaded && <CollectionTabs collections={collections} value={active?.id ?? allCards} margin={gutter} onChange={setTab}
                onEdit={(id) => openEditor(collections.find((collection) => collection.id === id))} onCreate={() => openEditor()} />}
            </View>
          </TabEntrance>}
        </View>}
        ListEmptyComponent={loaded ? (
          <View style={styles.message}>
            <Text accessibilityLiveRegion="polite" style={[type.secondary, styles.summaryText]}>
              {holdings.length ? 'No cards match your search.' : active ? 'No cards here yet.' : 'Your collection is empty.'}
            </Text>
            {holdings.length ? (
              <ActionButton label="Clear search and filters" secondary onPress={() => { setQuery(''); setFilter({sort: filter.sort}); }} />
            ) : !active ? <ActionButton label="Find cards" secondary onPress={() => router.push('/search')} />
              : !hasRule(active.rule) && <ActionButton label="Add cards" secondary onPress={() => openEditor(active, 'cards')} />}
          </View>
        ) : undefined} />
      <FilterSheet visible={filterOpen} onClose={() => setFilterOpen(false)}
        sort={{options: sorts, value: filter.sort, onChange: (value) => setFilter((current) => ({...current, sort: value as Sort}))}}
        filters={[
          {key: 'condition', label: 'Condition', icon: 'shield', options: conditionOptions, value: filter.condition,
            onChange: (value) => setFilter((current) => ({...current, condition: value as Condition | undefined}))},
          {key: 'variant', label: 'Variant', icon: 'star', options: variantOptions, value: filter.variant,
            onChange: (value) => setFilter((current) => ({...current, variant: value as Variant | undefined}))},
        ]} />
      {editor && <CollectionEditor key={editor.key} collection={editor.collection} start={editor.start} owned={ownedCards}
        visible={editing} onClose={() => setEditing(false)} onDismissed={clearEditor}
        onSave={(collection) => { save(collection); setTab(collection.id); setEditing(false); }}
        onDelete={(id) => { setTab(allCards); remove(id); setEditing(false); }} />}
      {managed && <CopyPanel key={managed.id} card={managed} copies={copies.get(managed.id) ?? noCopies} start="copies"
        visible={managing} onClose={closeCopies} onDismissed={clearCopies} onAdded={closeCopies} />}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { paddingHorizontal: gutter, paddingTop: ds.space.xxs, gap: cardGap },
  top: { gap: ds.space.lg },
  // The strip is as tall as a finger needs, the first row of cards moves up under it.
  tabs: { minHeight: ds.size.touch, marginTop: ds.space.sm, marginBottom: -20 },
  columns: { gap: cardGap },
  collectionSummary: { marginTop: -20 },
  summaryText: { color: colors.muted, fontVariant: ['tabular-nums'] },
  message: { alignItems: 'center', gap: ds.space.md, paddingTop: ds.space.sm, paddingBottom: ds.space.sm },
});

import { Image } from 'expo-image';
import { router, useFocusEffect, useIsFocused, useLocalSearchParams, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Touch } from '@/components/collector-motion';
import { CardPeek, PeekRise } from '@/components/collector-peek';
import { useStillSeen } from '@/components/page-stack';
import { PageEntrance, TabEntrance } from '@/components/tab-entrance';
import { Icon, IconButton, SearchField } from '@/components/collector-ui';
import { colors, ds, type } from '@/design';
import { pokemonArtwork } from '@/features/collection/catalog-entities';
import { formatPrice, type Card } from '@/features/collection/data';
import { useOwnership } from '@/features/collection/ownership';
import { ExpansionLogo } from '@/features/expansions/expansion-logo';

import { ArtistAvatar } from './artist-avatar';
import { CardArtwork, CardTap } from './cards';
import { marketValue } from './market-data';
import { goBack } from './navigation';
import { normalizeSearch, searchCatalog } from './search-index';

function closeSearch() {
  Keyboard.dismiss();
  goBack();
}

export function SearchScreen() {
  const {add} = useLocalSearchParams<{add?: string}>();
  const focused = useIsFocused();
  const seen = useStillSeen();
  const insets = useSafeAreaInsets();
  const {entries} = useOwnership();
  const list = useRef<FlatList<Card>>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const firstFocus = useRef(true);
  const openingDestination = useRef(false);
  const scrollOffset = useRef(0);
  const contentHeight = useRef(0);
  const savedOffset = useRef<number | null>(null);
  const restoringOffset = useRef<number | null>(null);
  const [resultsHeight, setResultsHeight] = useState(0);
  const [returnPosition, setReturnPosition] = useState<{offset: number; contentHeight: number} | null>(null);
  const [query, setQuery] = useState('');
  const owned = useMemo(() => new Set(entries.map(({cardId}) => cardId)), [entries]);
  const searching = normalizeSearch(query).length > 0;
  const results = useMemo(() => searchCatalog(query), [query]);
  const cards = results.cards;
  useEffect(() => {
    if (!focused) return;
    const timer = setTimeout(() => {
      const next = cards.slice(6, 10).flatMap(({image}) => typeof image === 'object' ? [image.uri] : []);
      if (next.length) void Image.prefetch(next, 'memory-disk').catch(() => undefined);
    }, 220);
    return () => clearTimeout(timer);
  }, [cards, focused]);
  // The keyboard closing can increase the viewport and clamp an offset near the end.
  const returnPadding = returnPosition ? Math.max(0, returnPosition.offset + resultsHeight - returnPosition.contentHeight) : 0;
  const canClose = useCallback(() => !openingDestination.current, []);

  useFocusEffect(useCallback(() => {
    openingDestination.current = false;
    const offset = savedOffset.current;
    savedOffset.current = null;
    restoringOffset.current = offset;
    const frame = requestAnimationFrame(() => {
      if (offset !== null && Math.abs(scrollOffset.current - offset) > 1) list.current?.scrollToOffset({offset, animated: false});
      if (firstFocus.current) {
        firstFocus.current = false;
        input.current?.focus();
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      restoringOffset.current = null;
      openingDestination.current = false;
    };
  }, []));

  function rememberResults() {
    savedOffset.current = scrollOffset.current;
    setReturnPosition({offset: scrollOffset.current, contentHeight: contentHeight.current});
    Keyboard.dismiss();
  }

  function updateQuery(text: string) {
    restoringOffset.current = null;
    setReturnPosition(null);
    list.current?.scrollToOffset({offset: 0, animated: false});
    scrollOffset.current = 0;
    setQuery(text);
  }

  function openCard(id: string) {
    if (openingDestination.current) return;
    openResult({pathname: '/card/[id]', params: {id, fromSearch: '1', ...(add === '1' ? {add} : {})}});
  }

  function openResult(href: Href) {
    if (openingDestination.current) return;
    openingDestination.current = true;
    rememberResults();
    // Whatever opens lies over the results, which stay as they are.
    router.push(href);
  }

  const suggestions = [
    ...results.sets.slice(0, 2).map(({value, score}) => ({key: `set:${value.catalogId}`, title: value.name, kind: 'Set', score,
      href: {pathname: '/expansion/[id]', params: {id: value.catalogId, fromSearch: '1'}} as const, artwork: <ExpansionLogo expansion={value} style={styles.suggestionImage} />})),
    ...results.pokemon.slice(0, 2).map(({value, score}) => ({key: `pokemon:${value.id}`, title: value.name, kind: 'Pokémon', score,
      href: {pathname: '/pokemon/[id]', params: {id: String(value.id), fromSearch: '1'}} as const,
      artwork: <Image source={pokemonArtwork(value.id)} style={styles.suggestionImage} contentFit="contain" cachePolicy="memory-disk" />})),
    ...results.artists.slice(0, 2).map(({value, score}) => ({key: `artist:${value.id}`, title: value.name, kind: 'Illustrator', score,
      href: {pathname: '/artist/[id]', params: {id: value.id, fromSearch: '1'}} as const, artwork: <ArtistAvatar artist={value} size={29} />})),
  ].sort((a, b) => b.score - a.score);

  return (
    <View style={styles.overlay} pointerEvents={focused ? 'auto' : 'none'}
      aria-hidden={!focused} accessibilityElementsHidden={!focused} importantForAccessibility={focused ? 'auto' : 'no-hide-descendants'}>
      {seen && <StatusBar style="light" />}
      <CardPeek onClose={closeSearch} canClose={canClose} closeLabel="Close search" dismissOnBackdrop={false} dim>
        {(close, arrival) => (
          <View style={styles.overlay}>
            <KeyboardAvoidingView enabled={Platform.OS === 'ios'} behavior="padding"
              style={[styles.page, {paddingTop: Math.max(insets.top + 10, 26)}]}>
              <PeekRise arrival={arrival} distance={6} style={styles.toolbar}>
                <View style={styles.field}>
                  <SearchField inputRef={input} onDark autoFocus value={query} onChangeText={updateQuery} style={styles.searchSurface}
                    placeholder="Search cards, sets, artists…" />
                </View>
                <IconButton name="close" label="Close search" iconSize={ds.icon.xl} iconColor={onDark} style={styles.close} onPress={() => {
                  Keyboard.dismiss();
                  close();
                }} />
              </PeekRise>
              {suggestions.length > 0 && <View style={styles.suggestionArea}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.suggestionRow}>
                  {suggestions.map(({key, title, kind, href, artwork}) => <Suggestion key={key} title={title} kind={kind}
                    artwork={artwork} onPress={() => openResult(href)} />)}
                </ScrollView>
              </View>}
              {searching && <PageEntrance><FlatList ref={list}
                style={styles.results} data={cards} fadingEdgeLength={{start: 24, end: 0}}
                keyExtractor={(item) => item.id} initialNumToRender={6} maxToRenderPerBatch={5} windowSize={5}
                keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}
                onLayout={({nativeEvent}) => setResultsHeight(nativeEvent.layout.height)}
                scrollEventThrottle={16}
                onScroll={({nativeEvent}) => {
                  scrollOffset.current = Math.max(0, nativeEvent.contentOffset.y);
                  const target = restoringOffset.current;
                  if (focused && target !== null && Math.abs(scrollOffset.current - target) < 1) restoringOffset.current = null;
                }}
                onScrollBeginDrag={() => { restoringOffset.current = null; }}
                onContentSizeChange={(_, height) => {
                  contentHeight.current = Math.max(0, height - returnPadding);
                  const target = restoringOffset.current;
                  if (focused && target !== null && height >= target + resultsHeight - 1) {
                    list.current?.scrollToOffset({offset: target, animated: false});
                  }
                }}
                contentContainerStyle={{paddingBottom: Math.max(insets.bottom, 14) + returnPadding}}
                ListHeaderComponent={cards.length ? (
                  <TabEntrance order={0} style={styles.resultHeader}>
                    <Text accessibilityRole="header" style={styles.resultTitle}>Cards</Text>
                    <Text style={styles.meta}>{cards.length}</Text>
                  </TabEntrance>
                ) : undefined}
                ListEmptyComponent={(
                  <View style={styles.empty}>
                    <Text style={styles.meta}>{suggestions.length ? 'No matching cards in the catalog.' : 'No matches.'}</Text>
                  </View>
                )}
                renderItem={({item, index}) => <TabEntrance order={1 + index}>
                  <ResultRow card={item} owned={owned.has(item.id)} artworkPriority={index < 5 ? 'high' : 'low'} onPress={() => openCard(item.id)} />
                </TabEntrance>}
              /></PageEntrance>}
            </KeyboardAvoidingView>
          </View>
        )}
      </CardPeek>
    </View>
  );
}

function ResultRow({card, owned, artworkPriority, onPress}: {
  card: Card; owned: boolean; artworkPriority: 'high' | 'low'; onPress: () => void;
}) {
  return (
    <CardTap label={`${card.name}, ${card.set}, ${card.number}`} onPress={onPress} style={styles.cardRow}>
      <CardArtwork card={card} priority={artworkPriority} />
      <View style={styles.identity}>
        <Text numberOfLines={1} style={styles.name}>{card.name}</Text>
        <Text numberOfLines={1} style={styles.meta}>{card.set} · {card.number}</Text>
      </View>
      <View style={styles.value}>
        <Text style={[styles.name, styles.numbers]}>{formatPrice(marketValue(card))}</Text>
        {owned && <Text style={styles.meta}>In collection</Text>}
      </View>
    </CardTap>
  );
}

function Suggestion({title, kind, artwork, onPress}: {title: string; kind: string; artwork: ReactNode; onPress: () => void}) {
  return (
    <Touch accessibilityRole="button" accessibilityLabel={`${kind}, ${title}`} onPress={onPress} style={styles.suggestion}>
      {artwork}
      <View style={styles.suggestionLabel}>
        <Text numberOfLines={1} style={styles.suggestionTitle}>{title}</Text>
        <Text style={styles.suggestionKind}>{kind}</Text>
      </View>
      <Icon name="chevron-right" size={ds.icon.xs} color={onDarkMuted} />
    </Touch>
  );
}

// Everything here sits right on the darkened blur.
const onDark = colors.white;
const onDarkMuted = colors.onDarkMuted;
const onDarkSurface = colors.onDarkSurface;

const styles = StyleSheet.create({
  overlay: {flex: 1},
  page: {flex: 1, paddingHorizontal: ds.space.xxs, gap: ds.space.sm},
  toolbar: {flexDirection: 'row', alignItems: 'center', gap: ds.space.sm},
  field: {flex: 1, minWidth: 0},
  searchSurface: {backgroundColor: onDarkSurface},
  close: {backgroundColor: onDarkSurface},
  suggestionArea: {height: 49, flexShrink: 0},
  suggestionRow: {gap: ds.space.xs, alignItems: 'center'},
  suggestion: {minHeight: ds.size.touch, maxWidth: 190, flexDirection: 'row', alignItems: 'center', gap: ds.space.xs, paddingLeft: ds.space.sm,
    paddingRight: ds.space.md, borderRadius: ds.radius.full, backgroundColor: onDarkSurface},
  suggestionImage: {width: 30, height: 29},
  suggestionLabel: {flexShrink: 1, minWidth: 0},
  suggestionTitle: {...ds.font.metaStrong, color: onDark},
  suggestionKind: {...ds.font.tiny, color: onDarkMuted},
  results: {flex: 1},
  resultHeader: {minHeight: 39, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: ds.space.sm, paddingTop: ds.space.xxs},
  resultTitle: {...ds.font.row, color: onDark},
  cardRow: {minHeight: 77, flexDirection: 'row', alignItems: 'center', gap: ds.space.md},
  identity: {flex: 1, minWidth: 0, gap: ds.space.hair},
  value: {alignItems: 'flex-end', gap: ds.space.hair},
  numbers: {fontVariant: ['tabular-nums']},
  name: {...type.row, color: onDark},
  meta: {...type.meta, color: onDarkMuted},
  empty: {paddingVertical: ds.space.lg},
});

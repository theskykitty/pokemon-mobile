import { Image } from 'expo-image';
import { router } from 'expo-router';
import { memo, useMemo, useRef, type ReactNode } from 'react';
import { Linking, StyleSheet, Text, View, useWindowDimensions, type FlatList } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { easeOut, Touch } from '@/components/collector-motion';
import { PeekBackdropSource } from '@/components/collector-peek';
import { Icon, IconButton } from '@/components/collector-ui';
import { KeptList, useKeptState } from '@/components/page-stack';
import { fadeMotion, PageEntrance, TabEntrance, useSwitchMotion } from '@/components/tab-entrance';
import { TextTabs } from '@/components/text-tabs';
import { useSidePage } from '@/components/side-page';
import { MorphText } from '@/components/motion-text';
import { colors, ds, shadows, type } from '@/design';
import { getPokemonCards, pokemonArtwork, type CatalogArtist, type PokemonSpecies } from '@/features/collection/catalog-entities';
import type { Card } from '@/features/collection/data';
import { artistEntity, pokemonEntity, type Entity } from '@/features/tracking/entities';
import { ProgressDial, useOwnedCards, useProgress } from '@/features/tracking/progress';
import { TrackButton, useTrackControl } from '@/features/tracking/tracking';

import { ArtistAvatar } from './artist-avatar';
import { CardArtwork, CardTap } from './cards';
import { EvolutionIsland, PokemonTypes } from './evolution';
import { goBack, useDockClearance } from './navigation';

export function ArtistProfile({artist}: {artist: CatalogArtist}) {
  return (
    <ProfilePage title={artist.name} cards={artist.cards} entity={artistEntity(artist)}>
      <TabEntrance order={0} style={styles.hero}>
        <ArtistAvatar artist={artist} size={86} />
        <Text accessibilityRole="header" style={[type.title, styles.name]}>{artist.name}</Text>
        <Text style={type.meta}>Illustrator</Text>
        {artist.portrait && <Touch accessibilityRole="link" style={styles.sourceLink}
          onPress={() => { if (artist.portrait) void Linking.openURL(artist.portrait.website); }}>
          <Text style={type.meta}>Artist profile</Text><Icon name="external-link" size={ds.icon.xs} color={colors.muted} />
        </Touch>}
      </TabEntrance>
    </ProfilePage>
  );
}

const speciesEntrance = FadeIn.duration(210).easing(easeOut);

export function PokemonProfile({pokemon: initialPokemon}: {pokemon: PokemonSpecies}) {
  const [pokemon, setPokemon] = useKeptState('species', initialPokemon);
  const reducedMotion = useReducedMotion();
  const entering = reducedMotion ? undefined : speciesEntrance;
  const cards = getPokemonCards(pokemon.id);
  return (
    <ProfilePage showDock title={pokemon.name} cards={cards} entity={pokemonEntity(pokemon)}>
      <TabEntrance order={0} style={styles.hero}>
        <Animated.View key={`artwork-${pokemon.id}`} entering={entering}>
          <Image source={pokemonArtwork(pokemon.id)} style={styles.heroArtwork} cachePolicy="memory-disk" contentFit="contain" />
        </Animated.View>
        <MorphText accessibilityRole="header" style={[type.title, styles.name]} value={pokemon.name} />
        <MorphText style={type.meta} value={`#${String(pokemon.id).padStart(4, '0')}${pokemon.region ? ` · ${pokemon.region}` : ''}`} />
        <PokemonTypes types={pokemon.types} />
      </TabEntrance>
      <TabEntrance order={1}><EvolutionIsland pokemon={pokemon} onSelect={setPokemon} /></TabEntrance>
    </ProfilePage>
  );
}

type ProfilePageProps = {title: string; cards: readonly Card[]; entity?: Entity; children?: ReactNode; showDock?: boolean};

/** Without an entity it only says that there is nothing to show. */
export function ProfilePage({title, cards, entity, children, showDock = true}: ProfilePageProps) {
  const insets = useSafeAreaInsets();
  const {close, slideStyle} = useSidePage(goBack);
  return (
    <PeekBackdropSource>
      <Animated.View style={[styles.page, {paddingTop: Math.max(insets.top, 24)}, slideStyle]}>
        {entity ? <TrackedProfile entity={entity} cards={cards} showDock={showDock} onBack={close}>{children}</TrackedProfile> : <>
          <View style={styles.toolbar}>
            <IconButton name="back" label="Back" onPress={close} />
            <Text accessibilityRole="header" numberOfLines={1} style={[type.control, styles.toolbarTitle]}>{title}</Text>
            <View style={styles.toolbarBalance} />
          </View>
          <Text style={[type.meta, styles.unavailable]}>Profile unavailable.</Text>
        </>}
      </Animated.View>
    </PeekBackdropSource>
  );
}

const tabs = [{value: 'All', label: 'All cards'}, {value: 'Missing', label: 'Missing'}] as const;

function TrackedProfile({entity, cards, showDock, onBack, children}: {
  entity: Entity; cards: readonly Card[]; showDock: boolean; onBack: () => void; children?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const dockClearance = useDockClearance();
  const {width} = useWindowDimensions();
  const list = useRef<FlatList<Card>>(null);
  const [tab, setTab] = useKeptState<'All' | 'Missing'>('tab', 'All');
  const owned = useOwnedCards();
  const {count, total} = useProgress()(entity);
  const track = useTrackControl(entity);
  const visible = useMemo(() => tab === 'Missing' ? cards.filter((card) => !owned.has(card.id)) : cards, [cards, owned, tab]);
  const {progress: fade, hide} = useSwitchMotion(tab, fadeMotion);
  const switchTab = (next: typeof tab) => {
    if (next === tab) return;
    hide();
    setTab(next);
  };
  const tileWidth = (Math.min(width, 600) - ds.space.page * 2 - ds.space.md * 2) / 3;
  return (
      <PageEntrance>
        <KeptList listRef={list} data={visible} keyExtractor={(card) => card.id} numColumns={3} showsVerticalScrollIndicator={false}
          style={styles.list} contentContainerStyle={[styles.listContent, {paddingBottom: Math.max(insets.bottom + 16, showDock ? dockClearance : 24)}]}
          columnWrapperStyle={styles.gridRow}
          ListHeaderComponent={<View style={styles.profileHeader}>
            {/* Scrolls away with the page, as on a set. */}
            <View style={styles.actions}>
              <IconButton name="back" label="Back" onPress={onBack} />
              <TrackButton control={track} />
            </View>
            {children}
            {total > 0 && <>
              <TabEntrance order={2} style={styles.progress}>
                <ProgressDial count={count} total={total} />
                <Text style={[type.secondary, styles.missing]}>{count} of {total} {total === 1 ? 'card' : 'cards'}</Text>
              </TabEntrance>
              <TabEntrance order={3} style={styles.tabs}><TextTabs options={tabs} value={tab} onChange={switchTab} /></TabEntrance>
            </>}
          </View>}
          ListEmptyComponent={<TabEntrance order={4} fade={fade}>
            <Text style={[type.secondary, styles.none]}>{total > 0 ? 'Nothing missing.' : 'No cards in this catalog yet.'}</Text>
          </TabEntrance>}
          renderItem={({item, index}) => <TabEntrance order={4 + Math.floor(index / 3)} fade={fade}>
            <ProfileCard card={item} owned={owned.has(item.id)} faded={tab === 'All' && !owned.has(item.id)} width={tileWidth} />
          </TabEntrance>}
        />
      </PageEntrance>
  );
}

const ProfileCard = memo(function ProfileCard({card, owned, faded, width}: {card: Card; owned: boolean; faded: boolean; width: number}) {
  return (
    <CardTap label={`${card.name}, ${card.set}, ${card.number}, ${owned ? 'owned' : 'missing'}`} style={[styles.gridCard, {width}]}
      onPress={() => router.push({pathname: '/card/[id]', params: {id: card.id}})}>
      <View style={styles.cardEdge}><CardArtwork card={card} style={[styles.cardArtwork, faded && styles.faded]} /></View>
      <Text numberOfLines={1} style={[type.row, faded && styles.fadedText]}>{card.name}</Text>
      <Text numberOfLines={1} style={type.meta}>{card.number} · {card.set}</Text>
    </CardTap>
  );
});

const styles = StyleSheet.create({
  page: {flex: 1, backgroundColor: colors.canvas},
  toolbar: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: ds.space.md, paddingHorizontal: ds.space.page, paddingVertical: ds.space.sm},
  toolbarTitle: {flex: 1, textAlign: 'center'},
  toolbarBalance: {width: ds.size.touch},
  unavailable: {paddingHorizontal: ds.space.page, paddingTop: ds.space.xs},
  faded: {opacity: 0.32},
  fadedText: {color: colors.muted},
  list: {flex: 1, alignSelf: 'center', width: '100%', maxWidth: 600},
  listContent: {paddingHorizontal: ds.space.page, paddingTop: ds.space.sm},
  gridRow: {gap: ds.space.md},
  profileHeader: {marginBottom: ds.space.md},
  actions: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: ds.space.sm},
  hero: {alignItems: 'center', gap: ds.space.xxs, marginBottom: ds.space.xxl},
  heroArtwork: {width: 148, height: 148},
  name: {textAlign: 'center', marginTop: ds.space.sm},
  sourceLink: {minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: ds.space.xs},
  // The ring with the count under it, as on a set.
  progress: {alignItems: 'center', gap: ds.space.lg, marginTop: ds.space.xxxl},
  missing: {color: colors.muted, fontVariant: ['tabular-nums']},
  tabs: {marginTop: ds.space.lg},
  none: {color: colors.muted, textAlign: 'center', paddingVertical: ds.space.lg},
  gridCard: {gap: ds.space.xxs, marginBottom: ds.space.xl},
  cardEdge: {borderRadius: ds.radius.art, boxShadow: shadows.card},
  cardArtwork: {width: '100%', borderRadius: ds.radius.art},
});

import { router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Touch } from '@/components/collector-motion';
import { Icon } from '@/components/collector-ui';
import { TabEntrance } from '@/components/tab-entrance';
import { TextTabs } from '@/components/text-tabs';
import { colors, ds, shadows, type } from '@/design';
import { getCardArtist, getCardPokemon } from '@/features/collection/catalog-entities';
import { formatPrice, getCard, type Card } from '@/features/collection/data';
import { useHistory, type OwnedEntry } from '@/features/collection/ownership';
import { menuDestinations, openPage } from '@/features/more/shared';
import { dayLabel } from '@/features/statistics/change-text';
import { ListEntrance, MoverRow, moversFor, openCard, rankMovers, signedPercentage } from '@/features/statistics/movers';
import { artistEntity, type Entity, EntityArtwork, pokemonEntity } from '@/features/tracking/entities';
import { ProgressRing, useProgress } from '@/features/tracking/progress';
import { useTracked } from '@/features/tracking/tracking';

import { ArtistAvatar } from './artist-avatar';
import { cardAspect, CardArtwork, CardTap } from './cards';
import { collectionSorts, orderCollection, type CollectionSort } from './collection-order';
import { holdingsFor } from './holdings';
import { marketPercentage, marketRanges, type MarketRange } from './market-data';
import { useWishlist } from './wishlist';

const gutter = ds.space.page;
const ownedWidth = 152;
const trackedWidth = 148;
const tileWidth = 104;
const maxMovers = 3;
const maxTiles = 10;
const pastWeek = marketRanges[1];
const smallestDrop = 0.05;
const maxDrops = 3;
const fewLeft = 5;
const maxClosest = 2;

function SectionLink({title, onPress}: {title: string; onPress: () => void}) {
  return (
    <Touch accessibilityRole="link" onPress={onPress} style={styles.header}>
      <Text style={type.section}>{title}</Text>
      <Icon name="chevron-right" size={ds.icon.md} color={colors.muted} />
    </Touch>
  );
}

/** The same order as on the Tracking page. */
function TrackingStrip() {
  const {tracked, loaded} = useTracked();
  return (
    <View style={styles.section}>
      <SectionLink title="Tracking" onPress={() => openPage('tracking')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {loaded && tracked.length === 0 && <AddTile label="Track a set, Pokémon or artist" style={[styles.trackedTile, styles.tracked]}
          onPress={() => openPage('tracking')} />}
        {tracked.slice(0, maxTiles).map(({entity, progress: {count, total}}) => (
          <CardTap key={entity.key} label={`${entity.name}, ${count} of ${total} owned`} style={styles.tracked}
            onPress={() => router.push(entity.href)}>
            <View style={styles.trackedTile}><EntityArtwork entity={entity} size="tile" /></View>
            <View style={styles.trackedCaption}>
              <View style={styles.trackedText}>
                <Text numberOfLines={1} style={type.row}>{entity.name}</Text>
                <Text style={[type.meta, styles.numbers]}>{count}/{total}</Text>
              </View>
              <ProgressRing count={count} total={total} />
            </View>
          </CardTap>
        ))}
      </ScrollView>
    </View>
  );
}

/** Owned cards by the chosen order, below each one is what decided its place. */
export function CollectionStrip({entries}: {entries: readonly OwnedEntry[]}) {
  const {history} = useHistory();
  const [sort, setSort] = useState<CollectionSort>('rarest');
  const cards = useMemo(() => orderCollection(entries, history, sort).slice(0, maxTiles), [entries, history, sort]);
  return (
    <View style={styles.collection}>
      <TabEntrance order={2} style={styles.header}>
        <TextTabs options={collectionSorts} value={sort} onChange={setSort} />
        <Touch accessibilityRole="link" accessibilityLabel="Collection" onPress={() => router.navigate('/collection')} style={styles.open}>
          <Icon name="arrow-up-right" size={ds.icon.md} color={colors.muted} />
        </Touch>
      </TabEntrance>
      {/* A new order starts from its first card again. */}
      <ScrollView key={sort} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {cards.map(({card, added}, index) => {
          const rarity = card.rarity === 'None' ? undefined : card.rarity;
          const caption = (sort === 'rarest' ? rarity : added && dayLabel(added)) || card.set;
          return (
            <ListEntrance key={card.id} list={sort} order={Math.min(index, 3)}>
              <CardTap label={`${card.name}, ${caption}`} onPress={() => openCard(card)} style={styles.owned}>
                <View style={styles.edge}>
                  <CardArtwork card={card} fullResolution previewThumbnail style={styles.ownedCard} />
                </View>
                <View>
                  <Text numberOfLines={1} style={type.row}>{card.name}</Text>
                  <Text numberOfLines={1} style={type.meta}>{caption}</Text>
                </View>
              </CardTap>
            </ListEntrance>
          );
        })}
      </ScrollView>
    </View>
  );
}

function NewsRow({artwork, title, detail, amount, change, spoken, onPress}: {
  artwork: ReactNode; title: string; detail: string; amount: string; change?: string; spoken: string; onPress: () => void;
}) {
  return (
    <CardTap label={`${title}, ${spoken}`} onPress={onPress} style={styles.news}>
      <View style={styles.thumb}>{artwork}</View>
      <View style={styles.trackedText}>
        <Text numberOfLines={1} style={type.row}>{title}</Text>
        <Text numberOfLines={1} style={type.meta}>{detail}</Text>
      </View>
      <View style={styles.newsValue}>
        <Text style={[type.row, styles.numbers]}>{amount}</Text>
        {change && <Text style={[type.meta, styles.numbers, {color: colors.negative}]}>{change}</Text>}
      </View>
    </CardTap>
  );
}

/** Only what is worth acting on: wished cards that got cheaper this week and collections a few cards from complete. */
export function NewStrip() {
  const {ids} = useWishlist();
  const {tracked} = useTracked();
  const drops = useMemo(() => {
    const wished = ids.flatMap((id) => getCard(id) ?? []).map((card) => ({card, quantity: 1, lastUpdated: 0}));
    return rankMovers(moversFor(wished, pastWeek), 'losers').filter(({ratio}) => ratio >= smallestDrop).slice(0, maxDrops);
  }, [ids]);
  const closest = tracked.filter(({progress: {count, total}}) => count > 0 && total > count && total - count <= fewLeft).slice(0, maxClosest);
  if (drops.length + closest.length === 0) return null;
  return (
    <View style={styles.section}>
      <View style={styles.header}><Text accessibilityRole="header" style={type.section}>New</Text></View>
      <View style={styles.rows}>
        {drops.map(({holding: {card}, value, opening, change}) => (
          <NewsRow key={card.id} title={card.name} detail="Wishlist, price dropped" onPress={() => openCard(card)}
            amount={formatPrice(value)} change={signedPercentage(change, opening) ?? undefined}
            spoken={`on your wishlist, ${formatPrice(value)}, down ${marketPercentage(change, opening)} in the past week`}
            artwork={<View>
              <CardArtwork card={card} style={styles.thumbCard} />
              <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.outline]} />
            </View>} />
        ))}
        {closest.map(({entity, progress: {count, total}}) => (
          <NewsRow key={entity.key} title={entity.name} detail="Almost complete" amount={`${total - count} left`}
            spoken={`almost complete, ${total - count} left`} onPress={() => router.push(entity.href)}
            artwork={<EntityArtwork entity={entity} size="thumb" />} />
        ))}
      </View>
    </View>
  );
}

/** Keeps an empty section on the page and starts it. */
function AddTile({label, style, onPress}: {label: string; style: StyleProp<ViewStyle>; onPress: () => void}) {
  return (
    <CardTap label={label} onPress={onPress} style={style}>
      <Icon name="plus" size={ds.icon.xl} color={colors.muted} />
    </CardTap>
  );
}

/** Wished cards, the latest first. */
function WishlistStrip() {
  const {ids, loaded} = useWishlist();
  const cards = [...ids].reverse().flatMap((id) => getCard(id) ?? []).slice(0, maxTiles);
  return (
    <View style={styles.section}>
      <SectionLink title="Wishlist" onPress={() => openPage('wishlist')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {loaded && cards.length === 0 && <AddTile label="Find a card for your wishlist" style={styles.addCard} onPress={() => router.push('/search')} />}
        {cards.map((card) => (
          <CardTap key={card.id} label={card.name} onPress={() => openCard(card)} style={styles.wish}>
            <View>
              <CardArtwork card={card} style={styles.wishCard} />
              <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.outline, styles.wishOutline]} />
            </View>
            <Text numberOfLines={1} style={type.meta}>{card.name}</Text>
          </CardTap>
        ))}
      </ScrollView>
    </View>
  );
}

/** Pokémon or artists of the owned cards. Those with the most of them first, then the latest. */
function OwnedStrip({title, page, entitiesOf, entries, children}: {
  title: string; page: 'pokedex' | 'artists'; entitiesOf: (card: Card) => readonly Entity[]; entries: readonly OwnedEntry[];
  children: (entity: Entity) => ReactNode;
}) {
  const {history} = useHistory();
  const progressOf = useProgress();
  const shown = useMemo(() => {
    // A repeated one keeps the place of its latest card.
    const found = new Map(orderCollection(entries, history, 'recent').flatMap(({card}) => entitiesOf(card)).map((entity) => [entity.key, entity]));
    return [...found.values()].map((entity) => ({entity, progress: progressOf(entity)}))
      .sort((a, b) => b.progress.count - a.progress.count).slice(0, maxTiles);
  }, [entitiesOf, entries, history, progressOf]);
  return (
    <View style={styles.section}>
      <SectionLink title={title} onPress={() => openPage(page)} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {shown.map(({entity, progress: {count, total}}) => (
          <CardTap key={entity.key} label={`${entity.name}, ${count} of ${total} owned`} style={styles.wish} onPress={() => router.push(entity.href)}>
            {children(entity)}
            <View>
              <Text numberOfLines={1} style={type.row}>{entity.name}</Text>
              <Text style={[type.meta, styles.numbers]}>{count}/{total}</Text>
            </View>
          </CardTap>
        ))}
      </ScrollView>
    </View>
  );
}

const pokemonOf = (card: Card) => getCardPokemon(card).map(pokemonEntity);
const artistOf = (card: Card) => {
  const artist = getCardArtist(card);
  return artist ? [artistEntity(artist)] : [];
};

/** The biggest changes in the range of the chart above. */
function StatisticsList({entries, range}: SectionProps) {
  const movers = useMemo(() => rankMovers(moversFor(holdingsFor(entries), range), 'all').slice(0, maxMovers), [entries, range]);
  return (
    <View style={styles.section}>
      <SectionLink title="Statistics" onPress={() => router.navigate({pathname: '/more/[page]', params: {page: 'statistics', tab: 'all', range: range.key}})} />
      <View style={styles.rows}>{movers.map((mover) => <MoverRow key={mover.holding.card.id} mover={mover} />)}</View>
    </View>
  );
}

type SectionProps = {entries: readonly OwnedEntry[]; range: MarketRange};

// Every item of the More menu has to be here, a new one without its section does not pass the typecheck.
const sections: Record<(typeof menuDestinations)[number]['key'], (props: SectionProps) => ReactNode> = {
  wishlist: () => <WishlistStrip />,
  tracking: () => <TrackingStrip />,
  // Nothing to show until alerts work.
  'price-alerts': () => null,
  pokedex: ({entries}) => <OwnedStrip title="Pokédex" page="pokedex" entitiesOf={pokemonOf} entries={entries}>
    {(entity) => <View style={[styles.trackedTile, styles.pokemonTile]}><EntityArtwork entity={entity} size="tile" /></View>}
  </OwnedStrip>,
  artists: ({entries}) => <OwnedStrip title="Artists" page="artists" entitiesOf={artistOf} entries={entries}>
    {(entity) => entity.kind === 'artist' && <ArtistAvatar artist={entity.value} size={tileWidth} />}
  </OwnedStrip>,
  statistics: (props) => <StatisticsList {...props} />,
  settings: () => <View style={styles.section}><SectionLink title="Settings" onPress={() => openPage('settings')} /></View>,
};

/** Everything from the More menu, in the same order. */
export function MoreSections(props: SectionProps) {
  return menuDestinations.map(({key}) => <TabEntrance key={key} order={8}>{sections[key](props)}</TabEntrance>);
}

const styles = StyleSheet.create({
  collection: {marginTop: ds.space.md},
  section: {marginTop: ds.space.xl},
  header: {minHeight: ds.size.touch, marginHorizontal: gutter, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  numbers: {fontVariant: ['tabular-nums']},
  tracked: {width: trackedWidth, gap: ds.space.sm},
  trackedCaption: {flexDirection: 'row', alignItems: 'center', gap: ds.space.sm},
  trackedText: {flex: 1, minWidth: 0},
  trackedTile: {height: 96, borderRadius: ds.radius.medium, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface},
  strip: {gap: ds.space.md, paddingHorizontal: gutter, paddingTop: ds.space.xxs, paddingBottom: ds.space.xs},
  // The arrow has 5 points of empty space on its right, so its visible edge lines up with the page margin.
  open: {width: ds.size.touch, height: ds.size.touch, marginRight: -5, alignItems: 'flex-end', justifyContent: 'center'},
  owned: {width: ownedWidth, gap: ds.space.md},
  edge: {borderRadius: ds.radius.art, boxShadow: shadows.card},
  ownedCard: {width: ownedWidth, borderRadius: ds.radius.art},
  wish: {width: tileWidth, gap: ds.space.sm},
  wishCard: {width: tileWidth, borderRadius: ds.radius.artSmall},
  wishOutline: {borderRadius: ds.radius.artSmall},
  addCard: {width: tileWidth, aspectRatio: cardAspect, borderRadius: ds.radius.artSmall, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface},
  pokemonTile: {height: tileWidth},
  rows: {marginHorizontal: gutter},
  news: {minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: ds.space.md},
  newsValue: {alignItems: 'flex-end'},
  thumb: {width: ds.size.touch, alignItems: 'center', justifyContent: 'center'},
  thumbCard: {width: ds.size.touch, borderRadius: ds.radius.artTiny},
  outline: {borderRadius: ds.radius.artTiny, borderWidth: 1, borderColor: colors.edge},
});

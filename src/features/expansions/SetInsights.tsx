import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { startTransition, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactElement } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { CollapsingContent } from '@/components/collapsing-content';
import { Touch } from '@/components/collector-motion';
import { Icon, IconButton } from '@/components/collector-ui';
import { useKeptScroll, useKeptState } from '@/components/page-stack';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { TabEntrance } from '@/components/tab-entrance';
import { UpcomingBadge } from '@/components/upcoming-badge';
import { colors, ds, hues, shadows, type } from '@/design';
import { pokemonArtwork, pokemonHref } from '@/features/collection/catalog-entities';
import { getCard, getSetCards, type Card } from '@/features/collection/data';
import { useHistory, useOwnership } from '@/features/collection/ownership';
import { CardArtwork, CardTap } from '@/features/collector/cards';
import { collectionValue, holdingsFor } from '@/features/collector/holdings';
import { marketValue } from '@/features/collector/market-data';
import { useDockClearance } from '@/features/collector/navigation';
import { RarityMark } from '@/features/collector/rarity-mark';
import { Activity } from '@/features/statistics/Activity';
import { cardsBy, figuresOf, pokemonBy, priceBars, recordsOf } from '@/features/statistics/card-stats';
import { dayLabel, wholePrice } from '@/features/statistics/change-text';
import { chartRest, setColor } from '@/features/statistics/chart-colors';
import { CountBars } from '@/features/statistics/CountBars';
import { PricedCardRow } from '@/features/statistics/movers';
import { Parts } from '@/features/statistics/Parts';
import { Section } from '@/features/statistics/Section';
import { lotsOf, type Lot } from '@/features/statistics/timeline';
import { pillPadding, TogglePills } from '@/features/statistics/TogglePills';
import { EntityRow } from '@/features/tracking/entities';
import { expansionProgress, ProgressRing, useOwnedCards, type Progress } from '@/features/tracking/progress';

import { goalFor, setGoal, useExpansionGoals } from './preferences';
import { SetCardRow, SetCardTile } from './set-cards';
import {
  artistsIn, milestonesOf, ownedInEveryVariant, rarityTallies, regionsIn, specialsIn, starsOf, variantTallies,
  type Milestone, type RarityTally, type Star,
} from './set-insights';
import { inkOn, SetLogo, SetPage, SetToolbar } from './set-top';
import { cardNumber, type Expansion, type Goal } from './sets';
import { useQuickAdd, variantToAdd } from './use-quick-add';

const gutter = ds.space.page;
const topCards = 10;
const maxArtists = 5;
/** The main Pokémon and two rows of three below it. */
const maxStars = 7;
const starCards = 4;
const columns = 3;
/** Cards of an unfolded rarity arrive in parts, so a tap on eighty of them answers at once. */
const cardsAtOnce = 12;
const chaseCards = 3;

const goals = [{value: 'Complete set', label: 'Complete set'}, {value: 'Master set', label: 'Master set'}] as const satisfies readonly {value: Goal; label: string}[];
const rarityModes = [{value: 'cards', label: 'Cards'}, {value: 'value', label: 'Value'}] as const;
type RarityMode = (typeof rarityModes)[number]['value'];
const contentModes = [{value: 'type', label: 'Type'}, {value: 'stage', label: 'Stage'}, {value: 'region', label: 'Region'}, {value: 'kind', label: 'Kind'}] as const;
type ContentMode = (typeof contentModes)[number]['value'];
const regionColors = [hues.red, hues.amber, hues.emerald, hues.blue, hues.violet, hues.pink, hues.cyan, hues.lime, hues.orange, hues.slate];

const count = (amount: number, thing: string) => `${amount} ${amount === 1 ? thing : `${thing}s`}`;

function chunk<T>(items: readonly T[], size: number) {
  return Array.from({length: Math.ceil(items.length / size)}, (_, index) => items.slice(index * size, (index + 1) * size));
}

/** Everything worth knowing about one set, and how far the collection is in it. */
export function SetInsights({expansion, onBack}: {expansion: Expansion; onBack: () => void}) {
  const setId = expansion.catalogId;
  const color = setColor(setId);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const {save, restore, stop} = useKeptScroll(useCallback((y: number) => scroll.current?.scrollTo({y, animated: false}), []));
  const dockClearance = useDockClearance();
  const owned = useOwnedCards();
  const {entries} = useOwnership();
  const {history} = useHistory();
  const goal = goalFor(expansion, useExpansionGoals());
  const [opened] = useState(Date.now);
  // A copy added from a card opened above this page is newer than the visit.
  const now = Math.max(opened, history?.changes.at(-1)?.time ?? 0);

  const cards = useMemo(() => getSetCards(setId), [setId]);
  const ranked = useMemo(() => [...cards].sort((a, b) => marketValue(b) - marketValue(a)), [cards]);
  const wholeSet = useMemo(() => cards.map((card) => ({card, quantity: 1, lastUpdated: 0})), [cards]);
  const yours = useMemo(() => collectionValue(holdingsFor(entries).filter(({card}) => card.setId === setId)), [entries, setId]);
  const stars = useMemo(() => starsOf(cards, owned, maxStars), [cards, owned]);
  const artists = useMemo(() => artistsIn(cards, owned, maxArtists), [cards, owned]);
  const records = useMemo(() => recordsOf(wholeSet), [wholeSet]);
  const rarities = useMemo(() => rarityTallies(cards, owned), [cards, owned]);
  const lots = useMemo(() => history ? lotsOf(history).filter(({cardId}) => getCard(cardId)?.setId === setId) : [], [history, setId]);

  const progress = expansionProgress(expansion, goal, owned);
  const whole = collectionValue(wholeSet);
  const missingWorth = cards.reduce((sum, card) => owned.has(card.id) ? sum : sum + marketValue(card), 0);
  const chaseShare = whole > 0 ? collectionValue(ranked.slice(0, chaseCards).map((card) => ({card, quantity: 1, lastUpdated: 0}))) / whole : 0;
  const steps = milestonesOf(progress);

  function openCard(card: Card) {
    router.push({pathname: '/card/[id]', params: {id: card.id, set: setId}});
  }

  const sections: (ReactElement | false)[] = [
    <View key="progress" style={styles.progress}>
      {expansion.variants !== undefined && <SegmentedTabs options={goals} value={goal} onChange={(value) => setGoal(expansion, value)} style={styles.goals} />}
      <View style={styles.milestones}>{steps.map((step) => <MilestoneRing key={step.percent} color={color} {...step} />)}</View>
      {goal === 'Master set' ? <>
        {variantTallies(cards, owned).map(({id, name, ...tally}) => <TallyRow key={id} label={name} {...tally} />)}
        <TallyRow label="In every variant" count={ownedInEveryVariant(cards, owned)} total={cards.length} />
      </> : <PrintedRows expansion={expansion} cards={cards} owned={(card) => owned.has(card.id)} />}
    </View>,
    stars.length > 0 && <Focus key="focus" stars={stars} color={color} onOpen={openCard} />,
    <Section key="top" title="Most valuable">
      <CardStrip items={ranked.slice(0, topCards).map((card) => ({key: card.id, card, caption: wholePrice(marketValue(card)), owned: owned.has(card.id)}))} onOpen={openCard} />
    </Section>,
    rarities.length > 0 && <Rarities key="rarities" rarities={rarities} goal={goal} onOpen={openCard} />,
    <Section key="value" title="Value">
      <View style={styles.figures}>
        <Figure label="Whole set" value={wholePrice(whole)} />
        <Figure label="Your cards" value={wholePrice(yours)} />
        <Figure label="Missing cards" value={wholePrice(missingWorth)} />
        <Figure label="Average card" value={wholePrice(cards.length ? whole / cards.length : 0)} />
        {cards.length > topCards && <Figure label={`In the top ${chaseCards} cards`} value={`${Math.round(chaseShare * 100)}%`} />}
      </View>
    </Section>,
    <Section key="prices" title="Price in Kč"><CountBars bars={priceBars(wholeSet)} color={colors.brand} unit="Kč" /></Section>,
    <Contents key="contents" holdings={wholeSet} />,
    artists.length > 0 && <Section key="artists" title="Artists">
      {artists.map(({entity, ...tally}) => <EntityRow key={entity.key} entity={entity} {...tally} onPress={open} />)}
    </Section>,
    records.length > 0 && <Section key="records" title="Records">
      {records.map(({label, card, amount}) => <PricedCardRow key={label} card={card} amount={amount} caption={label} spoken={`${label}, ${amount}`} />)}
    </Section>,
    history !== null && lots.some(({added}) => added !== undefined) && <View key="activity">
      <Activity lots={lots} startedAt={history.startedAt} now={now} />
      <Landmarks lots={lots} now={now} />
    </View>,
  ];

  return (
    <SetPage expansion={expansion}>
      <ScrollView ref={scroll} showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, {paddingBottom: Math.max(24, dockClearance)}]}
        scrollEventThrottle={32} onScroll={({nativeEvent}) => save(nativeEvent.contentOffset.y)} onScrollBeginDrag={stop} onContentSizeChange={restore}>
        <SetToolbar expansion={expansion} page="Insights" onBack={onBack} />
        <TabEntrance order={0}>
          <SetLogo expansion={expansion} />
          <View style={styles.upcoming}><UpcomingBadge /></View>
          <Text style={[type.section, styles.total]}>{progress.count} of {progress.total}</Text>
        </TabEntrance>
        {sections.filter((section) => section !== false).map((section, index) => (
          <TabEntrance key={section.key} order={1 + index}>{section}</TabEntrance>
        ))}
      </ScrollView>
    </SetPage>
  );
}

function PrintedRows({expansion, cards, owned}: {expansion: Expansion; cards: readonly Card[]; owned: (card: Card) => boolean}) {
  // Without secret rares it would only repeat the whole set.
  if (expansion.secret === undefined) return null;
  const printed = cards.filter((card) => card.printed);
  const secret = cards.filter((card) => !card.printed);
  return <>
    <TallyRow label="Printed cards" count={printed.filter(owned).length} total={printed.length} />
    <TallyRow label="Secret rares" count={secret.filter(owned).length} total={secret.length} />
  </>;
}

function TallyRow({label, count, total}: Progress & {label: string}) {
  return (
    <View accessible accessibilityLabel={`${label}, ${count} of ${total}`} style={styles.tally}>
      <Text style={[type.secondary, styles.flex]}>{label}</Text>
      <Text style={[type.row, styles.numbers]}>{count}/{total}</Text>
      <ProgressRing count={count} total={total} />
    </View>
  );
}

const ringSize = 60;
const ringStroke = 5;
const ringRadius = (ringSize - ringStroke) / 2;
const ringLength = 2 * Math.PI * ringRadius;
const ring = {cx: ringSize / 2, cy: ringSize / 2, r: ringRadius, fill: 'none', strokeWidth: ringStroke};

/** Fills on the way to its quarter of the set, then turns into a check. */
function MilestoneRing({percent, color, count: have, total}: Milestone & {color: string}) {
  const reached = total > 0 && have >= total;
  const left = total - have;
  const share = have > 0 && total > 0 ? Math.max(0.04, have / total) : 0;
  return (
    <View accessible accessibilityLabel={reached ? `${percent}% reached` : `${left} to ${percent}%`} style={styles.milestone}>
      <View style={[styles.ring, reached && {backgroundColor: color}]}>
        {reached ? <Icon name="check" size={ds.icon.xxl} color={inkOn(color)} /> : <>
          <Svg width={ringSize} height={ringSize} viewBox={`0 0 ${ringSize} ${ringSize}`} style={StyleSheet.absoluteFill}>
            <Circle {...ring} stroke={`${color}24`} />
            {share > 0 && <Circle {...ring} stroke={color} strokeLinecap="round" strokeDasharray={[share * ringLength, ringLength]}
              transform={`rotate(-90 ${ringSize / 2} ${ringSize / 2})`} />}
          </Svg>
          <Text allowFontScaling={false} style={styles.percent}>{percent}%</Text>
        </>}
      </View>
      <Text numberOfLines={1} style={[type.meta, styles.numbers]}>{reached ? `${percent}%` : `${left} left`}</Text>
    </View>
  );
}

type StripItem = {key: string; card: Card; caption: string; owned?: boolean};

/** Runs to the edges of the screen, the first and the last card stop on the page margin. */
function CardStrip({items, onOpen}: {items: readonly StripItem[]; onOpen: (card: Card) => void}) {
  return (
    <FlatList horizontal data={items} keyExtractor={({key}) => key} showsHorizontalScrollIndicator={false}
      initialNumToRender={4} windowSize={5} style={styles.strip} contentContainerStyle={styles.stripContent}
      renderItem={({item: {card, caption, owned}}) => (
        <CardTap label={[card.name, cardNumber(card.number), caption, owned && 'owned'].filter(Boolean).join(', ')} onPress={() => onOpen(card)} style={styles.stripCard}>
          <View style={styles.stripEdge}><CardArtwork card={card} style={styles.stripImage} /></View>
          <Text numberOfLines={1} style={type.row}>{card.name}</Text>
          <View style={styles.stripPrice}>
            <Text numberOfLines={1} style={[type.meta, styles.numbers]}>{caption}</Text>
            {owned && <Icon name="check" size={ds.icon.xs} />}
          </View>
        </CardTap>
      )} />
  );
}

function Figure({label, value}: {label: string; value: string}) {
  return (
    <View accessible accessibilityLabel={`${label}, ${value}`} style={styles.figure}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[type.section, styles.numbers]}>{value}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={type.meta}>{label}</Text>
    </View>
  );
}

/** Who the set is about. The main Pokémon comes with its cards, the others lead to their page. */
function Focus({stars: [main, ...others], color, onOpen}: {stars: readonly Star[]; color: string; onOpen: (card: Card) => void}) {
  const rows = chunk(others, columns);
  return (
    <Section title="In focus">
      <View style={styles.focus}>
        <View style={[styles.main, {backgroundColor: `${color}0D`}]}>
          <Touch accessibilityRole="button" accessibilityLabel={`${main.pokemon.name}, ${count(main.total, 'card')}, ${main.count} owned`}
            onPress={() => open(pokemonHref(main.pokemon.id))} style={styles.mainTop}>
            <View style={styles.flex}>
              <Text numberOfLines={2} style={type.title}>{main.pokemon.name}</Text>
              <Text style={[type.secondary, styles.numbers]}>{count(main.total, 'card')} · {main.count} owned</Text>
            </View>
            <Image source={pokemonArtwork(main.pokemon.id)} style={styles.mainArtwork} contentFit="contain" cachePolicy="memory-disk" />
          </Touch>
          <View style={styles.mainCards}>
            {main.cards.slice(0, starCards).map((card) => (
              <CardTap key={card.id} label={`${card.name}, ${cardNumber(card.number)}`} onPress={() => onOpen(card)} style={styles.mainCard}>
                <View style={styles.smallEdge}><CardArtwork card={card} style={styles.smallImage} /></View>
              </CardTap>
            ))}
            {Array.from({length: starCards - Math.min(starCards, main.cards.length)}, (_, empty) => <View key={empty} style={styles.mainCard} />)}
          </View>
        </View>
        {rows.map((row) => (
          <View key={row[0].pokemon.id} style={styles.focusRow}>
            {row.map(({pokemon, count: have, total}) => (
              <Touch key={pokemon.id} accessibilityRole="button" accessibilityLabel={`${pokemon.name}, ${have} of ${total} owned`}
                onPress={() => open(pokemonHref(pokemon.id))} style={styles.star}>
                <Image source={pokemonArtwork(pokemon.id)} style={styles.starArtwork} contentFit="contain" cachePolicy="memory-disk" />
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={type.row}>{pokemon.name}</Text>
                <Text style={[type.meta, styles.numbers]}>{have}/{total}</Text>
              </Touch>
            ))}
            {Array.from({length: columns - row.length}, (_, empty) => <View key={empty} style={styles.flex} />)}
          </View>
        ))}
      </View>
    </Section>
  );
}

/** Owned part of each rarity, by cards or by what they cost. A tap unfolds its cards right there. */
function Rarities({rarities, goal, onOpen}: {
  rarities: readonly RarityTally[]; goal: Goal; onOpen: (card: Card) => void;
}) {
  const [mode, setMode] = useKeptState<RarityMode>('rarities', 'cards');
  const [listView, setListView] = useKeptState('rarityList', false);
  const [unfolded, setUnfolded] = useKeptState<readonly string[]>('unfolded', []);
  const highest = Math.max(1, ...rarities.map(({worth}) => worth));

  function toggle(rarity: string) {
    setUnfolded((current) => current.includes(rarity) ? current.filter((item) => item !== rarity) : [...current, rarity]);
  }

  return (
    <Section title="Rarities">
      <View style={styles.rarityTools}>
        <TogglePills options={rarityModes} value={mode} onChange={setMode} style={styles.toolPills} />
        <IconButton name={listView ? 'grid' : 'list'} label={listView ? 'Show cards in a grid' : 'Show cards in a list'}
          iconSize={ds.icon.xl} style={styles.toolIcon} onPress={() => setListView((value) => !value)} />
      </View>
      {rarities.map((tally) => <Rarity key={tally.rarity} tally={tally} highest={mode === 'value' ? highest : undefined} goal={goal}
        listView={listView} unfolded={unfolded.includes(tally.rarity)} onToggle={() => toggle(tally.rarity)} onOpen={onOpen} />)}
    </Section>
  );
}

function Rarity({tally, highest, goal, listView, unfolded, onToggle, onOpen}: {
  tally: RarityTally; /** The most expensive rarity, when the bars compare what they cost. */ highest?: number;
  goal: Goal; listView: boolean; unfolded: boolean; onToggle: () => void; onOpen: (card: Card) => void;
}) {
  const {rarity, cards, count: have, total, worth, ownedWorth} = tally;
  // Folded cards stay loaded, so they can fold with a motion and come back at once.
  const [opened, setOpened] = useState(unfolded);
  if (unfolded && !opened) setOpened(true);
  const byValue = highest !== undefined;
  const share = byValue ? ownedWorth / Math.max(1, worth) : have / total;
  return (
    <View>
      <Touch accessibilityRole="button" accessibilityState={{expanded: unfolded}} accessibilityLabel={`${rarity}, ${have} of ${total} owned, ${wholePrice(worth)}`}
        onPress={onToggle} style={styles.rarity}>
        <View style={styles.mark}><RarityMark rarity={rarity} size={18} /></View>
        <View style={styles.rarityBody}>
          <View style={styles.rarityText}>
            <Text numberOfLines={1} style={[type.secondary, styles.flex]}>{rarity}</Text>
            <Text style={[type.secondary, styles.numbers]}>{byValue ? wholePrice(worth) : `${have}/${total}`}</Text>
          </View>
          <View style={[styles.track, {backgroundColor: byValue ? chartRest : colors.selected, width: byValue ? `${Math.max(2, worth / highest * 100)}%` : '100%'}]}>
            <View style={[styles.fill, {width: `${share * 100}%`}]} />
          </View>
        </View>
        <View style={unfolded && styles.turned}><Icon name="chevron-down" size={ds.icon.md} color={colors.muted} /></View>
      </Touch>
      {/* Reaches a little past the margin, folding would cut the shadows of the cards. */}
      <View style={styles.fold}>
        <CollapsingContent visible={unfolded}>
          {opened && <RarityCards cards={cards} goal={goal} listView={listView} onOpen={onOpen} />}
        </CollapsingContent>
      </View>
    </View>
  );
}

function RarityCards({cards, goal, listView, onOpen}: {cards: readonly Card[]; goal: Goal; listView: boolean; onOpen: (card: Card) => void}) {
  const owned = useOwnedCards();
  const {entries} = useOwnership();
  const add = useQuickAdd();
  const [shown, setShown] = useState(cardsAtOnce);
  useEffect(() => {
    if (shown >= cards.length) return;
    const frame = requestAnimationFrame(() => startTransition(() => setShown((current) => current + cardsAtOnce)));
    return () => cancelAnimationFrame(frame);
  }, [cards.length, shown]);
  const visible = cards.slice(0, shown);
  const open = (id: string) => {
    const card = getCard(id);
    if (card) onOpen(card);
  };
  if (listView) {
    return <View style={styles.cards}>{visible.map((card) => (
      <SetCardRow key={card.id} card={card} quantity={entries.reduce((sum, entry) => entry.cardId === card.id ? sum + entry.quantity : sum, 0)}
        faded={!owned.has(card.id)} onOpen={open}
        onAdd={() => add(card, variantToAdd(card, goal, owned.get(card.id)))} />
    ))}</View>;
  }
  return <View style={[styles.cards, styles.grid]}>{chunk(visible, columns).map((row) => (
    <View key={row[0].id} style={styles.gridRow}>
      {row.map((card) => <SetCardTile key={card.id} card={card} owned={owned.has(card.id)} faded={!owned.has(card.id)} onOpen={open} />)}
      {Array.from({length: columns - row.length}, (_, empty) => <View key={empty} style={styles.flex} />)}
    </View>
  ))}</View>;
}

function open(href: Href) {
  router.push(href);
}

type Holdings = Parameters<typeof priceBars>[0];

function partsBy(holdings: Holdings, mode: ContentMode) {
  if (mode === 'kind') return cardsBy(holdings, [], 'kind');
  if (mode !== 'region') return pokemonBy(holdings, mode);
  return regionsIn(holdings.map(({card}) => card)).map((region, index) => ({...region, id: region.name, color: regionColors[index] ?? chartRest}));
}

/** What the whole set is made of, owned or not. */
function Contents({holdings}: {holdings: Holdings}) {
  const [picked, setPicked] = useKeptState<ContentMode>('contents', 'type');
  const views = contentModes.map((mode) => ({...mode, parts: partsBy(holdings, mode.value)}))
    .filter(({parts}) => parts.length > 1);
  const shown = views.find(({value}) => value === picked) ?? views[0];
  const {pokemon, artists, averageHp} = figuresOf(holdings);
  return (
    <Section title="In this set">
      <View style={[styles.figures, shown && styles.aboveParts]}>
        {pokemon > 0 && <Figure label="Pokémon" value={String(pokemon)} />}
        {specialsIn(holdings.map(({card}) => card)).map(({label, count: amount}) => <Figure key={label} label={label} value={String(amount)} />)}
        {artists > 0 && <Figure label="Artists" value={String(artists)} />}
        {averageHp !== null && <Figure label="Average HP" value={String(averageHp)} />}
      </View>
      {shown && views.length > 1 && <TogglePills options={views} value={shown.value} onChange={setPicked} style={styles.pills} />}
      {shown && <Parts parts={shown.parts.map(({count: value, ...part}) => ({...part, value, amount: String(value)}))} />}
    </Section>
  );
}

/** The first card of the set that is still owned, and the newest one. */
function Landmarks({lots, now}: {lots: readonly Lot[]; now: number}) {
  const kept = lots.filter(({gone}) => gone === undefined);
  const dated = kept.flatMap(({cardId, added}) => added === undefined ? [] : [{cardId, added}]).sort((a, b) => a.added - b.added);
  // Cards from before the history have no date, one of them may have been the first.
  const first = dated.length === kept.length ? dated[0] : undefined;
  const last = dated.at(-1);
  const rows = [
    first && last !== first && {label: 'First card', ...first},
    last && {label: 'Last added', ...last},
  ].filter((row) => !!row);
  return <View style={styles.landmarks}>{rows.map(({label, cardId, added}) => {
    const card = getCard(cardId);
    const day = dayLabel(added, now);
    return card && <PricedCardRow key={label} card={card} amount={day} caption={label} spoken={`${label}, ${day}`} />;
  })}</View>;
}

const styles = StyleSheet.create({
  upcoming: {alignItems: 'center', marginBottom: ds.space.md},
  flex: {flex: 1, minWidth: 0},
  content: {paddingHorizontal: gutter},
  numbers: {fontVariant: ['tabular-nums']},
  // The word inside the first pill starts on the margin.
  goals: {marginBottom: ds.space.lg},
  pills: {marginLeft: -pillPadding, marginBottom: ds.space.xs},
  milestones: {flexDirection: 'row', justifyContent: 'space-between', marginTop: ds.space.lg, marginBottom: ds.space.xxl},
  milestone: {width: ringSize, alignItems: 'center', gap: ds.space.xs},
  ring: {width: ringSize, height: ringSize, borderRadius: ringSize / 2, alignItems: 'center', justifyContent: 'center'},
  percent: {...ds.font.label, color: colors.ink, fontVariant: ['tabular-nums']},
  tally: {minHeight: ds.size.touch, flexDirection: 'row', alignItems: 'center', gap: ds.space.lg},
  strip: {marginHorizontal: -gutter, marginTop: ds.space.sm},
  // Room for the shadow of the cards, a scrolling view would cut it off.
  stripContent: {paddingHorizontal: gutter, paddingVertical: ds.space.xxs, gap: ds.space.lg},
  stripCard: {width: 112, gap: ds.space.xxs},
  stripEdge: {borderRadius: ds.radius.art, boxShadow: shadows.card, marginBottom: ds.space.xxs},
  stripImage: {width: '100%', aspectRatio: 312 / 435, borderRadius: ds.radius.art},
  stripPrice: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: ds.space.xs},
  figures: {flexDirection: 'row', flexWrap: 'wrap', rowGap: ds.space.lg},
  figure: {width: '33.33%', paddingRight: ds.space.sm, gap: ds.space.hair},
  rarity: {minHeight: ds.size.row, flexDirection: 'row', alignItems: 'center', gap: ds.space.md, marginRight: -6},
  mark: {width: 30, alignItems: 'flex-start'},
  rarityBody: {flex: 1, minWidth: 0, gap: ds.space.xs},
  rarityText: {flexDirection: 'row', alignItems: 'baseline', gap: ds.space.md},
  track: {height: 6, borderRadius: ds.radius.bar, overflow: 'hidden'},
  fill: {height: '100%', borderRadius: ds.radius.bar, backgroundColor: colors.brand},
  turned: {transform: [{rotate: '180deg'}]},
  fold: {marginHorizontal: -ds.space.xxs},
  cards: {paddingHorizontal: ds.space.xxs, paddingTop: ds.space.sm, paddingBottom: ds.space.xl},
  grid: {gap: ds.space.xl},
  gridRow: {flexDirection: 'row', gap: ds.space.md},
  rarityTools: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  toolPills: {marginLeft: -pillPadding},
  // The icon ends on the page margin, its touch area reaches past it.
  toolIcon: {backgroundColor: 'transparent', marginRight: -11},
  total: {textAlign: 'center', marginTop: ds.space.lg, fontVariant: ['tabular-nums']},
  progress: {marginTop: ds.space.xxxl},
  focus: {gap: ds.space.md, marginTop: ds.space.xxs},
  main: {borderRadius: ds.radius.panel, padding: ds.space.lg, gap: ds.space.md},
  mainTop: {flexDirection: 'row', alignItems: 'center', gap: ds.space.md},
  mainArtwork: {width: 128, height: 128},
  mainCards: {flexDirection: 'row', gap: ds.space.sm},
  mainCard: {flex: 1, minWidth: 0},
  smallEdge: {borderRadius: ds.radius.artSmall, boxShadow: shadows.card},
  smallImage: {width: '100%', aspectRatio: 312 / 435, borderRadius: ds.radius.artSmall},
  focusRow: {flexDirection: 'row', gap: ds.space.md},
  star: {backgroundColor: colors.surface, flex: 1, minWidth: 0, alignItems: 'center', borderRadius: ds.radius.group, paddingHorizontal: ds.space.sm, paddingVertical: ds.space.md},
  starArtwork: {width: 72, height: 72, marginBottom: ds.space.xs},
  aboveParts: {marginBottom: ds.space.lg},
  landmarks: {marginTop: ds.space.lg},
});

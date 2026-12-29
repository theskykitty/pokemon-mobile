import { router, type Href } from 'expo-router';
import { useMemo, useState, type ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, ds, type } from '@/design';
import { cards as catalog } from '@/features/collection/data';
import type { OwnedEntry } from '@/features/collection/ownership';
import type { Holding } from '@/features/collector/holdings';
import { entities, EntityRow, type EntityKind } from '@/features/tracking/entities';
import { useProgress } from '@/features/tracking/progress';

import {
  cardsBy, dexOf, figuresOf, hpBars, pokemonBy, priceBars, recordsOf, yearBars, type CardMode, type Count, type Region,
} from './card-stats';
import { wholePrice } from './change-text';
import { barColors } from './chart-colors';
import { CountBars } from './CountBars';
import { ListEntrance, PricedCardRow } from './movers';
import { Parts } from './Parts';
import { Section } from './Section';
import { pillPadding, TogglePills } from './TogglePills';

const pokemonModes = [
  {value: 'type', label: 'Type'},
  {value: 'stage', label: 'Stage'},
] as const;
const cardModes = [
  {value: 'kind', label: 'Kind'},
  {value: 'rarity', label: 'Rarity'},
  {value: 'finish', label: 'Finish'},
  {value: 'condition', label: 'Condition'},
] as const satisfies readonly {value: CardMode; label: string}[];
const topModes = [
  {value: 'pokemon', label: 'Pokémon'},
  {value: 'set', label: 'Sets'},
  {value: 'artist', label: 'Artists'},
] as const satisfies readonly {value: EntityKind; label: string}[];
const maxTop = 5;
const number = new Intl.NumberFormat('cs-CZ');

const asParts = (counts: readonly Count[]) => counts.map(({count, ...part}) => ({...part, value: count, amount: number.format(count)}));

/** What the collection is made of. Counts every copy, unless it says otherwise. */
export function CardStats({holdings, entries}: {holdings: readonly Holding[]; entries: readonly OwnedEntry[]}) {
  const [pokemonMode, setPokemonMode] = useState<'type' | 'stage'>('type');
  const [cardMode, setCardMode] = useState<CardMode>('kind');
  const figures = useMemo(() => figuresOf(holdings), [holdings]);
  const dex = useMemo(() => dexOf(holdings), [holdings]);
  const records = useMemo(() => recordsOf(holdings), [holdings]);
  const pokemon = pokemonBy(holdings, pokemonMode);
  const hp = hpBars(holdings);
  const sections: (ReactElement | false)[] = [
    <Section key="cards" title="Cards">
      <Text style={[type.title, styles.total]}>{number.format(figures.copies)}</Text>
      <View style={styles.figures}>
        <Figure label="Different" value={number.format(figures.different)} />
        <Figure label="Extra copies" value={number.format(figures.doubles)} />
        <Figure label="Sets" value={number.format(figures.sets)} />
        <Figure label="Pokémon" value={number.format(figures.pokemon)} />
        <Figure label="Artists" value={number.format(figures.artists)} />
        <Figure label="Of all cards" value={shareOf(figures.different, catalog.length)} />
        <Figure label="Average price" value={wholePrice(figures.averageWorth)} />
        <Figure label="Extras worth" value={wholePrice(figures.doublesWorth)} />
        {figures.averageHp !== null && <Figure label="Average HP" value={number.format(figures.averageHp)} />}
      </View>
    </Section>,
    pokemon.length > 0 && <Section key="pokemon" title="Pokémon by">
      <TogglePills options={pokemonModes} value={pokemonMode} onChange={setPokemonMode} style={styles.pills} />
      <Parts parts={asParts(pokemon)} />
    </Section>,
    <Section key="by" title="Cards by">
      <TogglePills options={cardModes} value={cardMode} onChange={setCardMode} style={styles.pills} />
      <Parts parts={asParts(cardsBy(holdings, entries, cardMode))} />
    </Section>,
    <Section key="price" title="Price in Kč"><CountBars bars={priceBars(holdings)} color={barColors.price} unit="Kč" /></Section>,
    hp.some(({count}) => count > 0) && <Section key="hp" title="HP"><CountBars bars={hp} color={barColors.hp} unit="HP" /></Section>,
    <Section key="year" title="Released"><CountBars bars={yearBars(holdings)} color={barColors.year} /></Section>,
    <Section key="dex" title="Pokédex">
      <Text style={[type.secondary, styles.dexTotal]}>{number.format(dex.count)} of {number.format(dex.total)} Pokémon with a card</Text>
      {dex.regions.map((region) => <RegionRow key={region.name} region={region} />)}
    </Section>,
    <MostCollected key="top" />,
    records.length > 0 && <Section key="records" title="Records">
      {records.map(({label, card, amount}) => <PricedCardRow key={label} card={card} amount={amount} caption={label} spoken={`${label}, ${amount}`} />)}
    </Section>,
  ];
  return sections.filter((section) => section !== false).map((section, index) => <ListEntrance key={section.key} list="cards" order={index}>{section}</ListEntrance>);
}

function shareOf(count: number, total: number) {
  const percent = count / total * 100;
  return percent < 1 ? '<1%' : `${Math.floor(percent)}%`;
}

function Figure({label, value}: {label: string; value: string}) {
  return (
    <View accessible accessibilityLabel={`${label}, ${value}`} style={styles.figure}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[type.section, styles.numbers]}>{value}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={type.meta}>{label}</Text>
    </View>
  );
}

function RegionRow({region: {name, count, total}}: {region: Region}) {
  return (
    <View accessible accessibilityLabel={`${name}, ${count} of ${total}`} style={styles.region}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[type.secondary, styles.regionName]}>{name}</Text>
      <View style={styles.track}><View style={[styles.fill, {width: `${count / total * 100}%`}]} /></View>
      <Text style={[type.secondary, styles.numbers, styles.regionCount]}>{count}/{total}</Text>
    </View>
  );
}

/** By how many different cards of each there are. */
function MostCollected() {
  const [picked, setPicked] = useState<(typeof topModes)[number]['value'] | null>(null);
  const progressOf = useProgress();
  const top = useMemo(() => topModes.map((mode) => ({...mode, rows: entities[mode.value]
    .map((entity) => ({entity, ...progressOf(entity)})).filter(({count}) => count > 0)
    .sort((a, b) => b.count - a.count || b.count / b.total - a.count / a.total).slice(0, maxTop)}))
    // Trainers and energies have no Pokémon to show.
    .filter(({rows}) => rows.length > 0), [progressOf]);
  const shown = top.find(({value}) => value === picked) ?? top[0];
  if (!shown) return null;
  return (
    <Section title="Most collected">
      <TogglePills options={top} value={shown.value} onChange={setPicked} style={styles.pills} />
      {shown.rows.map(({entity, count, total}) => <EntityRow key={entity.key} entity={entity} count={count} total={total} onPress={open} />)}
    </Section>
  );
}

function open(href: Href) {
  router.push(href);
}

const styles = StyleSheet.create({
  total: {fontFamily: ds.family.semibold, fontVariant: ['tabular-nums']},
  figures: {flexDirection: 'row', flexWrap: 'wrap', rowGap: ds.space.lg, marginTop: ds.space.md},
  figure: {width: '33.33%', paddingRight: ds.space.sm, gap: ds.space.hair},
  numbers: {fontVariant: ['tabular-nums']},
  // The word inside the first pill starts on the margin.
  pills: {marginLeft: -pillPadding},
  dexTotal: {marginBottom: ds.space.xs},
  region: {minHeight: 33, flexDirection: 'row', alignItems: 'center', gap: ds.space.md},
  regionName: {width: 64},
  track: {flex: 1, height: 8, borderRadius: ds.radius.bar, overflow: 'hidden', backgroundColor: colors.selected},
  fill: {height: '100%', borderRadius: ds.radius.bar, backgroundColor: barColors.dex},
  regionCount: {minWidth: 56, textAlign: 'right', color: colors.muted},
});

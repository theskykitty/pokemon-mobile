import { router, type Href } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Touch } from '@/components/collector-motion';
import { Icon } from '@/components/collector-ui';
import { colors, ds, type } from '@/design';
import { artistHref, getCardArtist, getCardPokemon, pokemonHref } from '@/features/collection/catalog-entities';
import type { Card } from '@/features/collection/data';

import { brightGlass } from './detail-glass';

const dateFormat = new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'});

type Trait = {label: string; value?: string; href?: Href};

export function CardFacts({card}: {card: Card}) {
  const {details} = card;
  const artist = getCardArtist(card);
  const [pokemon] = getCardPokemon(card);
  const traits: Trait[] = [
    {label: 'Set', value: card.set, href: {pathname: '/expansion/[id]', params: {id: card.setId}}},
    {label: 'Rarity', value: card.rarity === 'None' ? undefined : card.rarity},
    {label: 'Illustrator', value: artist?.name ?? card.illustrator, href: artist ? artistHref(artist.id) : undefined},
    {label: 'Energy', value: details.energy},
    {label: 'Released', value: details.released ? dateFormat.format(new Date(details.released)) : undefined},
    {label: 'HP', value: details.hp === undefined ? undefined : String(details.hp)},
    {label: 'Stage', value: details.stage},
    {label: 'Pokédex', value: details.nationalNumber ? `#${details.nationalNumber}` : undefined, href: pokemon ? pokemonHref(pokemon.id) : undefined},
    {label: details.kind === 'trainer' ? 'Trainer type' : 'Energy type', value: details.subtype},
    {label: 'Cameos', value: details.cameos?.join(', ')},
    {label: 'Regulation mark', value: details.regulationMark},
  ];

  const known = traits.filter(({value}) => value);
  const rows = Array.from({length: Math.ceil(known.length / 2)}, (_, index) => known.slice(index * 2, index * 2 + 2));

  return (
    <View style={styles.grid}>
      {rows.map((row) => <View key={row[0].label} style={styles.row}>
        {row.map(({label, value, href}) => {
          const content = <>
            <View style={styles.value}>
              <Text style={[type.row, styles.valueText]}>{value}</Text>
              {href && <Icon name="chevron-right" size={ds.icon.xs} color={colors.muted} />}
            </View>
            <Text style={type.meta}>{label}</Text>
          </>;
          return href ? <Touch key={label} accessibilityRole="button" accessibilityLabel={`${label}, ${value}`}
            onPress={() => router.push(href)} style={styles.tile}>{content}</Touch>
            : <View key={label} accessible style={styles.tile}>{content}</View>;
        })}
        {row.length === 1 && <View style={styles.empty} />}
      </View>)}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {gap: ds.space.sm},
  row: {flexDirection: 'row', gap: ds.space.sm},
  tile: {flex: 1, minWidth: 0, gap: ds.space.hair, paddingVertical: ds.space.md, paddingHorizontal: ds.space.lg, borderRadius: ds.radius.medium, ...brightGlass},
  empty: {flex: 1},
  value: {flexDirection: 'row', alignItems: 'center', gap: ds.space.xxs},
  valueText: {flexShrink: 1},
});

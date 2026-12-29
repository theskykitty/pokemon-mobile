import { Image } from 'expo-image';
import type { Href } from 'expo-router';
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, ds, type } from '@/design';
import {
  artistHref, catalogArtists, getArtist, getPokemon, getPokemonCards, pokemonArtwork, pokemonHref, pokemonSpecies,
  type CatalogArtist, type PokemonSpecies,
} from '@/features/collection/catalog-entities';
import { ArtistAvatar } from '@/features/collector/artist-avatar';
import { CardTap } from '@/features/collector/cards';
import { ExpansionLogo } from '@/features/expansions/expansion-logo';
import { expansions, type Expansion } from '@/features/expansions/sets';

import { ProgressRing, type Progress } from './progress';

/** Something with cards to collect. Its key is what tracking saves. */
export type Entity = {key: string; name: string; href: Href} & (
  | {kind: 'set'; value: Expansion} | {kind: 'artist'; value: CatalogArtist} | {kind: 'pokemon'; value: PokemonSpecies}
);
export type EntityKind = Entity['kind'];

export function setEntity(value: Expansion): Entity {
  return {kind: 'set', key: `set:${value.catalogId}`, name: value.name, value, href: {pathname: '/expansion/[id]', params: {id: value.catalogId}}};
}

export function artistEntity(value: CatalogArtist): Entity {
  return {kind: 'artist', key: `artist:${value.id}`, name: value.name, value, href: artistHref(value.id)};
}

export function pokemonEntity(value: PokemonSpecies): Entity {
  return {kind: 'pokemon', key: `pokemon:${value.id}`, name: value.name, value, href: pokemonHref(value.id)};
}

export function getEntity(key: string): Entity | undefined {
  const split = key.indexOf(':');
  const kind = key.slice(0, split);
  const id = key.slice(split + 1);
  if (kind === 'set') {
    const expansion = expansions.find(({catalogId}) => catalogId === id);
    return expansion && setEntity(expansion);
  }
  if (kind === 'artist') {
    const artist = getArtist(id);
    return artist && artistEntity(artist);
  }
  const pokemon = kind === 'pokemon' ? getPokemon(Number(id)) : undefined;
  return pokemon && pokemonEntity(pokemon);
}

/** Everything the catalog has cards for. */
export const entities: Record<EntityKind, readonly Entity[]> = {
  set: expansions.map(setEntity),
  pokemon: pokemonSpecies.filter(({id}) => getPokemonCards(id).length > 0).map(pokemonEntity),
  artist: [...catalogArtists].sort((a, b) => a.name.localeCompare(b.name)).map(artistEntity),
};

const artworkSizes = {
  thumb: {logo: {width: 44, height: 30}, pokemon: {width: 44, height: 44}, avatar: 44},
  row: {logo: {width: 68, height: 42}, pokemon: {width: 52, height: 48}, avatar: 46},
  tile: {logo: {width: 108, height: 60}, pokemon: {width: 80, height: 76}, avatar: 68},
};

export function EntityArtwork({entity, size}: {entity: Entity; size: keyof typeof artworkSizes}) {
  const {logo, pokemon, avatar} = artworkSizes[size];
  if (entity.kind === 'set') return <ExpansionLogo expansion={entity.value} style={logo} />;
  if (entity.kind === 'artist') return <ArtistAvatar artist={entity.value} size={avatar} />;
  return <Image source={pokemonArtwork(entity.value.id)} recyclingKey={entity.key} style={pokemon} contentFit="contain" cachePolicy="memory-disk" />;
}

/** One row of every list of sets, artists and Pokémon. */
export const EntityRow = memo(function EntityRow({entity, meta, count, total, color, onPress}: Progress & {
  entity: Entity; meta?: string; /** Of the ring. */ color?: string; onPress: (href: Href) => void;
}) {
  return (
    <CardTap label={`${entity.name}${meta ? `, ${meta}` : ''}, ${count} of ${total} owned`} onPress={() => onPress(entity.href)} style={styles.row}>
      <View style={styles.artwork}><EntityArtwork entity={entity} size="row" /></View>
      <View style={styles.identity}>
        <Text numberOfLines={2} style={type.row}>{entity.name}</Text>
        {meta && <Text numberOfLines={1} style={type.meta}>{meta}</Text>}
      </View>
      <Text style={[styles.count, count === 0 && styles.none]}>{count}/{total}</Text>
      <ProgressRing count={count} total={total} color={color} />
    </CardTap>
  );
});

/** What tells an entity apart in a list of its own kind. */
export function entityDetail(entity: Entity) {
  if (entity.kind === 'set') return entity.value.date;
  return entity.kind === 'pokemon' ? `#${String(entity.value.id).padStart(4, '0')}` : undefined;
}

const styles = StyleSheet.create({
  row: {minHeight: 76, paddingVertical: ds.space.md, flexDirection: 'row', alignItems: 'center', gap: ds.space.lg},
  artwork: {width: 68, alignItems: 'center', justifyContent: 'center'},
  identity: {flex: 1, minWidth: 0},
  count: {...ds.font.label, color: colors.ink, fontVariant: ['tabular-nums']},
  none: {color: colors.muted},
});

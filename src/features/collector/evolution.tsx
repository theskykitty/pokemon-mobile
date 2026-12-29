import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Fragment } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Touch } from '@/components/collector-motion';
import { Icon } from '@/components/collector-ui';
import { colors, ds, type, typeInk } from '@/design';
import { evolutionPaths, pokemonArtwork, pokemonHref, type PokemonSpecies } from '@/features/collection/catalog-entities';

export function PokemonTypes({types}: {types: readonly string[]}) {
  return <View style={styles.types}>{types.map((name) => (
    <Text key={name} style={[styles.typeTag, {color: typeInk[name] ?? colors.muted}]}>{name}</Text>
  ))}</View>;
}

function EvolutionNode({pokemon, current, onSelect}: {
  pokemon: PokemonSpecies;
  current: boolean;
  onSelect?: (pokemon: PokemonSpecies) => void;
}) {
  const disabled = current && onSelect !== undefined;
  return (
    <Touch accessibilityRole="button" accessibilityLabel={`View ${pokemon.name}`} accessibilityState={{selected: current, disabled}}
      disabled={disabled} style={[styles.node, current && styles.current]}
      onPress={() => {
        if (onSelect) onSelect(pokemon);
        else router.push(pokemonHref(pokemon.id));
      }}>
      <Image source={pokemonArtwork(pokemon.id)} style={styles.sprite} contentFit="contain" cachePolicy="memory-disk" />
      <Text style={styles.dexNumber}>#{String(pokemon.id).padStart(4, '0')}</Text>
      <Text numberOfLines={2} style={styles.name}>{pokemon.name}</Text>
      <PokemonTypes types={pokemon.types} />
    </Touch>
  );
}

export function EvolutionIsland({pokemon, onSelect}: {
  pokemon: PokemonSpecies;
  onSelect?: (pokemon: PokemonSpecies) => void;
}) {
  const onProfile = onSelect !== undefined;
  const paths = evolutionPaths(pokemon);
  const trunk = paths[0].filter((node, depth) => paths.every((path) => path[depth]?.id === node.id));
  const branches = paths.map((path) => path.slice(trunk.length)).filter((path) => path.length);
  const singleSpecies = paths.length === 1 && trunk.length === 1;

  function showPath(nodes: readonly PokemonSpecies[], branch: boolean) {
    return <View style={styles.path}>
      {nodes.map((node, index) => (
        <Fragment key={node.id}>
          {(index > 0 || branch) && <View style={styles.connector}>
            <Icon name="chevron-right" size={ds.icon.md} color={colors.muted} />
            {node.evolution && <Text style={styles.condition}>{node.evolution}</Text>}
          </View>}
          <EvolutionNode pokemon={node} current={node.id === pokemon.id} onSelect={onSelect} />
        </Fragment>
      ))}
    </View>;
  }

  return (
    <View style={styles.island}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={type.section}>{singleSpecies && !onProfile ? 'Pokémon' : 'Evolution'}</Text>
        {!onProfile && pokemon.region && <Text style={type.meta}>{pokemon.region}</Text>}
      </View>
      {showPath(trunk, false)}
      {branches.length > 0 && <View style={styles.branches}>
        {branches.map((branch) => <View key={branch[0].id} style={styles.branch}>{showPath(branch, true)}</View>)}
      </View>}
      {singleSpecies && onProfile && <Text style={type.meta}>{pokemon.name} has no evolutions.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  island: {gap: ds.space.md},
  heading: {flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: ds.space.sm},
  path: {flexDirection: 'row', alignItems: 'stretch', gap: ds.space.hair},
  node: {flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'flex-start', paddingHorizontal: ds.space.hair, paddingVertical: ds.space.xs, borderRadius: ds.radius.medium},
  current: {backgroundColor: colors.selected},
  sprite: {width: '100%', maxWidth: 76, height: 66},
  dexNumber: {...ds.font.tiny, color: colors.muted, fontVariant: ['tabular-nums']},
  name: {...ds.font.metaStrong, textAlign: 'center', color: colors.ink, marginTop: ds.space.hair},
  types: {flexDirection: 'row', justifyContent: 'center', columnGap: ds.space.xxs, flexWrap: 'wrap'},
  typeTag: {...ds.font.tinyStrong},
  connector: {width: 39, alignItems: 'center', justifyContent: 'center', gap: ds.space.hair},
  condition: {...ds.font.tiny, color: colors.muted, textAlign: 'center'},
  branches: {borderTopColor: colors.line, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: ds.space.xs, flexDirection: 'row', flexWrap: 'wrap', rowGap: ds.space.xxs},
  branch: {width: '50%', minWidth: 0},
});

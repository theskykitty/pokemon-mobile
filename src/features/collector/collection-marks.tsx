import { Image } from 'expo-image';
import Svg, { Path } from 'react-native-svg';

import { colors, hues } from '@/design';
import { getArtist, pokemonArtwork } from '@/features/collection/catalog-entities';
import { ExpansionLogo } from '@/features/expansions/expansion-logo';
import { expansions } from '@/features/expansions/sets';

import { ArtistAvatar } from './artist-avatar';
import { hasRule, ruleKeys, type CustomCollection, type RuleKey } from './custom-collections';
import shapes from './collection-icon-shapes.json';
import { RarityMark } from './rarity-mark';

/** The same icons the More menu uses for these pages. */
export const ruleIcons: Record<RuleKey, string> = {pokemon: 'book-open', rarity: 'star', set: 'sets', artist: 'feather'};

/** The picture of a rule value: the Pokémon, the printed rarity symbol, the logo of a set or the artist. */
export function RuleMark({rule, value, size}: {rule: RuleKey; value: string; size: number}) {
  if (rule === 'pokemon') {
    return <Image source={pokemonArtwork(Number(value))} recyclingKey={value} style={{width: size, height: size}} contentFit="contain" cachePolicy="memory-disk" />;
  }
  if (rule === 'rarity') return <RarityMark rarity={value} size={size * 0.7} />;
  if (rule === 'set') {
    const expansion = expansions.find(({catalogId}) => catalogId === value);
    return expansion ? <ExpansionLogo expansion={expansion} style={{width: size * 1.7, height: size * 0.9}} /> : null;
  }
  const artist = getArtist(value);
  return artist ? <ArtistAvatar artist={artist} size={size * 0.9} /> : null;
}

export type CollectionTint = 'gray' | 'red' | 'orange' | 'yellow' | 'green' | 'cyan' | 'indigo' | 'purple';
export const collectionTints: readonly {name: CollectionTint; label: string; color: string}[] = [
  {name: 'gray', label: 'Gray', color: hues.slate},
  {name: 'red', label: 'Red', color: hues.red},
  {name: 'orange', label: 'Orange', color: hues.orange},
  {name: 'yellow', label: 'Yellow', color: hues.yellow},
  {name: 'green', label: 'Green', color: hues.green},
  {name: 'cyan', label: 'Cyan', color: hues.cyan},
  {name: 'indigo', label: 'Indigo', color: hues.indigo},
  {name: 'purple', label: 'Purple', color: hues.purple},
];

/** Icons saved before there were colors to choose keep a fitting one. */
const firstTints: Partial<Record<string, CollectionTint>> = {
  'heart-filled': 'red', star: 'yellow', zap: 'yellow', feather: 'green', shield: 'indigo', target: 'orange', tag: 'purple', 'book-open': 'purple',
};

/** Icons to choose from, with words to find them by. Made by scripts/build-collection-icons.py. */
export const collectionIcons: readonly {name: string; label: string; words: string; path: string}[] = shapes;
const paths = new Map(shapes.map(({name, path}) => [name, path]));

export function tintOf(tint?: string, icon?: string): CollectionTint {
  return collectionTints.find(({name}) => name === tint)?.name ?? firstTints[icon ?? ''] ?? 'gray';
}

export function tintColor(tint: CollectionTint) {
  return collectionTints.find(({name}) => name === tint)?.color ?? colors.muted;
}

/** `color` is for places where the color says something else than the tint of the collection. */
export function CollectionIcon({name, tint, color, size}: {name: string; tint?: string; color?: string; size: number}) {
  const path = paths.get(name);
  if (!path) return null;
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={path} fill={color ?? tintColor(tintOf(tint, name))} /></Svg>;
}

/** The chosen icon. Without one a smart collection shows what its first rule follows. */
export function CollectionMark({collection: {icon, tint, rule}, size}: {collection: Pick<CustomCollection, 'icon' | 'tint' | 'rule'>; size: number}) {
  if (icon) return <CollectionIcon name={icon} tint={tint} size={size} />;
  if (!hasRule(rule)) return null;
  const key = ruleKeys.find((item) => rule[item] !== undefined);
  const value = key && rule[key]?.[0];
  return key && value !== undefined ? <RuleMark rule={key} value={value} size={size * 1.25} /> : null;
}

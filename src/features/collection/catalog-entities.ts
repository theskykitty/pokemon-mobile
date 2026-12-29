import type { Href } from 'expo-router';

import { cards, type Card } from './data';

export type PokemonSpecies = {
  id: number;
  name: string;
  slug: string;
  types: readonly string[];
  region?: string;
  habitat?: string;
  parent?: number;
  evolution?: string;
  locations?: readonly [string, readonly string[]][];
};

type ArtistPortrait = {source: number; website: string};
export type CatalogArtist = {id: string; name: string; cards: readonly Card[]; portrait?: ArtistPortrait};

const portraits: Partial<Record<string, ArtistPortrait>> = {
  'mitsuhiro-arita': {source: require('@/assets/artists/mitsuhiro-arita.png'), website: 'https://mitsuhiroarita.com/artist/'},
  'akira-egawa': {source: require('@/assets/artists/akira-egawa.jpg'), website: 'https://www.ptcgic-cr.com/2024/en/column/article-3/'},
  'narumi-sato': {source: require('@/assets/artists/narumi-sato.jpg'), website: 'https://www.ptcgic-cr.com/2024/en/column/article-3/'},
};

export const pokemonSpecies = require('./pokedex.json') as readonly PokemonSpecies[];
const pokemonById = new Map(pokemonSpecies.map((pokemon) => [pokemon.id, pokemon]));
const childrenByParent = new Map<number, PokemonSpecies[]>();
const cardsByPokemon = new Map<number, Card[]>();
const artistsById = new Map<string, CatalogArtist & {cards: Card[]}>();

for (const pokemon of pokemonSpecies) {
  if (pokemon.parent === undefined) continue;
  const children = childrenByParent.get(pokemon.parent) ?? [];
  children.push(pokemon);
  childrenByParent.set(pokemon.parent, children);
}

function artistId(name: string) {
  return name.normalize('NFKC').trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
}

function nameTokens(name: string) {
  return ` ${name.toLowerCase().replace(/[^\p{L}\p{N}♀♂]+/gu, ' ').trim()} `;
}

const speciesNames = pokemonSpecies.map((pokemon) => ({id: pokemon.id, name: nameTokens(pokemon.name)}));

function dexIds(card: Card): readonly number[] {
  if (card.details.nationalNumbers?.length) return card.details.nationalNumbers;
  if (card.details.nationalNumber) return [card.details.nationalNumber];
  if (card.details.kind !== 'pokemon') return [];
  const name = nameTokens(card.name);
  return speciesNames.filter((species) => name.includes(species.name)).map((species) => species.id);
}

for (const card of cards) {
  // Only its own cards. A Pokémon merely seen in the background does not count.
  for (const id of new Set(dexIds(card))) {
    const group = cardsByPokemon.get(id) ?? [];
    group.push(card);
    cardsByPokemon.set(id, group);
  }
  if (!card.illustrator) continue;
  const id = artistId(card.illustrator);
  if (!id) continue;
  const artist = artistsById.get(id);
  if (artist) artist.cards.push(card);
  else artistsById.set(id, {id, name: card.illustrator, cards: [card], portrait: portraits[id]});
}

function newestFirst(left: Card, right: Card) {
  return (right.details.released ?? '').localeCompare(left.details.released ?? '');
}

for (const group of cardsByPokemon.values()) group.sort(newestFirst);
for (const artist of artistsById.values()) artist.cards.sort(newestFirst);

export const catalogArtists: readonly CatalogArtist[] = [...artistsById.values()];

export function getArtist(id: string): CatalogArtist | undefined {
  return artistsById.get(id);
}

export function getCardArtist(card: Card) {
  return card.illustrator ? getArtist(artistId(card.illustrator)) : undefined;
}

export function getPokemon(id: number) {
  return pokemonById.get(id);
}

export function getCardPokemon(card: Card) {
  return dexIds(card).flatMap((id) => getPokemon(id) ?? []);
}

export function getPokemonCards(id: number): readonly Card[] {
  return cardsByPokemon.get(id) ?? [];
}

export function evolutionPaths(pokemon: PokemonSpecies) {
  let root = pokemon;
  while (root.parent !== undefined) {
    const previous = getPokemon(root.parent);
    if (!previous) break;
    root = previous;
  }
  function pathsFrom(node: PokemonSpecies): PokemonSpecies[][] {
    const children = childrenByParent.get(node.id);
    return children?.length ? children.flatMap((child) => pathsFrom(child).map((branch) => [node, ...branch])) : [[node]];
  }
  return pathsFrom(root);
}

export function pokemonArtwork(id: number) {
  return {uri: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`};
}

export function pokemonHref(id: number): Href {
  return `/pokemon/${id}` as Href;
}

export function artistHref(id: string): Href {
  return `/artist/${encodeURIComponent(id)}` as Href;
}

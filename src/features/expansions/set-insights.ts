import { getCardArtist, getCardPokemon, type PokemonSpecies } from '@/features/collection/catalog-entities';
import { variantLabels, variants, type Card } from '@/features/collection/data';
import { marketValue } from '@/features/collector/market-data';
import { artistEntity, type Entity } from '@/features/tracking/entities';
import type { OwnedCards, Progress } from '@/features/tracking/progress';

const milestones = [25, 50, 75, 100] as const;
export type Milestone = Progress & {percent: number};

/** How many cards each quarter of the set takes. */
export function milestonesOf({count, total}: Progress): Milestone[] {
  return milestones.map((percent) => ({percent, count, total: Math.ceil(total * percent / 100)}));
}

/** A set prints its stars again and again in the rare arts, so those say the most about who it is about. */
const artWeights: readonly [RegExp, number][] = [
  [/mega hyper/i, 6], [/special illustration|hyper rare/i, 5], [/secret|futuristic/i, 4],
  [/illustration|ultra|mega attack|rgb|vmax|vstar/i, 3], [/double rare|holo rare v/i, 2],
];
const weightOf = ({rarity = ''}: Card) => artWeights.find(([pattern]) => pattern.test(rarity))?.[1] ?? 1;

/** A Pokémon with its cards in the set, the rarest first. */
export type Star = Progress & {pokemon: PokemonSpecies; cards: readonly Card[]};

/** Who the set is about, the main one first. */
export function starsOf(cards: readonly Card[], owned: OwnedCards, limit: number): Star[] {
  const found = new Map<number, {pokemon: PokemonSpecies; cards: Card[]; weight: number}>();
  for (const card of cards) {
    for (const pokemon of getCardPokemon(card)) {
      const star = found.get(pokemon.id) ?? {pokemon, cards: [], weight: 0};
      star.cards.push(card);
      star.weight += weightOf(card);
      found.set(pokemon.id, star);
    }
  }
  return [...found.values()].filter((star) => star.cards.length > 1)
    .sort((a, b) => b.weight - a.weight || b.cards.length - a.cards.length).slice(0, limit)
    .map(({pokemon, cards: own}) => ({
      pokemon, cards: own.sort((a, b) => weightOf(b) - weightOf(a)), total: own.length, count: own.filter(({id}) => owned.has(id)).length,
    }));
}

export type Tally = Progress & {id: string; name: string};

/** Cards that exist in each variant, and how many of those are owned in it. */
export function variantTallies(cards: readonly Card[], owned: OwnedCards): Tally[] {
  return variants.flatMap((variant) => {
    const printed = cards.filter((card) => card.variants.includes(variant));
    if (printed.length === 0) return [];
    return [{id: variant, name: variantLabels[variant], total: printed.length, count: printed.filter(({id}) => owned.get(id)?.has(variant)).length}];
  });
}

export function ownedInEveryVariant(cards: readonly Card[], owned: OwnedCards) {
  return cards.filter((card) => card.variants.every((variant) => owned.get(card.id)?.has(variant))).length;
}

/** `worth` is one copy of every card of that rarity, `ownedWorth` the part of it that is owned. */
export type RarityTally = Progress & {rarity: string; cards: readonly Card[]; worth: number; ownedWorth: number};

/** From the rarity with the most expensive cards. */
export function rarityTallies(cards: readonly Card[], owned: OwnedCards): RarityTally[] {
  const groups = new Map<string, Card[]>();
  for (const card of cards) {
    // The catalog says None where the card has no rarity.
    if (!card.rarity || card.rarity === 'None') continue;
    const group = groups.get(card.rarity);
    if (group) group.push(card);
    else groups.set(card.rarity, [card]);
  }
  const worthOf = (group: readonly Card[]) => group.reduce((sum, card) => sum + marketValue(card), 0);
  return [...groups].map(([rarity, group]) => {
    const have = group.filter(({id}) => owned.has(id));
    return {rarity, cards: group, count: have.length, total: group.length, worth: worthOf(group), ownedWorth: worthOf(have)};
  }).sort((a, b) => b.worth / b.total - a.worth / a.total);
}

export type Featured = Progress & {entity: Entity};

/** Who drew the most cards of the set. Counts only cards of this set. */
export function artistsIn(cards: readonly Card[], owned: OwnedCards, limit: number): Featured[] {
  const found = new Map<string, Featured>();
  for (const card of cards) {
    const artist = getCardArtist(card);
    if (!artist) continue;
    const item = found.get(artist.id) ?? {entity: artistEntity(artist), count: 0, total: 0};
    item.total += 1;
    if (owned.has(card.id)) item.count += 1;
    found.set(artist.id, item);
  }
  return [...found.values()].sort((a, b) => b.total - a.total || b.count - a.count).slice(0, limit);
}

/** Cards by the region their Pokémon comes from, the most common first. */
export function regionsIn(cards: readonly Card[]) {
  const counts = new Map<string, number>();
  for (const card of cards) {
    const region = getCardPokemon(card)[0]?.region;
    if (region) counts.set(region, (counts.get(region) ?? 0) + 1);
  }
  return [...counts].map(([name, count]) => ({name, count})).sort((a, b) => b.count - a.count);
}

/** Strong Pokémon by what stands in their name, the kinds the set does not have are left out. */
export function specialsIn(cards: readonly Card[]) {
  const pokemon = cards.filter(({details}) => details.kind === 'pokemon');
  return [
    {label: 'Mega Pokémon', count: pokemon.filter(({name}) => /^(Mega|M) .*\bex$/i.test(name)).length},
    {label: 'Pokémon ex', count: pokemon.filter(({name}) => / ex$/i.test(name) && !/^Mega /i.test(name)).length},
    {label: 'Pokémon V', count: pokemon.filter(({name}) => / (V|VMAX|VSTAR)$/.test(name)).length},
    {label: 'Trainers', count: cards.filter(({details}) => details.kind === 'trainer').length},
  ].filter(({count}) => count > 0);
}

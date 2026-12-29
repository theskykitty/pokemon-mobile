import { getCardArtist, getCardPokemon, getPokemonCards, pokemonSpecies } from '@/features/collection/catalog-entities';
import { conditions, variantLabels, variants, type Card } from '@/features/collection/data';
import type { OwnedEntry } from '@/features/collection/ownership';
import type { Holding } from '@/features/collector/holdings';
import { marketValue } from '@/features/collector/market-data';

import { chartRest, conditionColors, finishColors, kindColors, rarityColor, stageColors, typeColors } from './chart-colors';

export type Count = {id: string; name: string; count: number; color: string};
export type Bar = {label: string; count: number};

const maxGroups = 6;
const kindNames = {pokemon: 'Pokémon', trainer: 'Trainer', energy: 'Energy', other: 'Other'};
const crown = 100;
const priceSteps = [0, 10, 50, 100, 500];
const hpSteps = [0, 70, 100, 150, 250];

function counted<T>(items: readonly T[], idOf: (item: T) => string | undefined, quantityOf: (item: T) => number) {
  const counts = new Map<string, number>();
  for (const item of items) {
    const id = idOf(item);
    if (id) counts.set(id, (counts.get(id) ?? 0) + quantityOf(item));
  }
  return [...counts].sort(([, a], [, b]) => b - a);
}

/** Ranges from each step up to the next one, the last one has no end. Values that go by a unit end one before the next step. */
function ranges(steps: readonly number[], unit: number, holdings: readonly Holding[], valueOf: (card: Card) => number | undefined): Bar[] {
  const bars = steps.map((from, index) => ({
    label: index === 0 ? `<${steps[1]}` : index === steps.length - 1 ? `${from}+` : `${from}–${steps[index + 1] - unit}`, count: 0,
  }));
  for (const {card, quantity} of holdings) {
    const value = valueOf(card);
    if (value !== undefined) bars[steps.findLastIndex((from) => value >= from)].count += quantity;
  }
  return bars;
}

const quantityOf = ({quantity}: {quantity: number}) => quantity;
const isPokemon = ({card}: Holding) => card.details.kind === 'pokemon';
/** Fossils are trainers with HP, but not Pokémon. */
const hpOf = ({details}: Card) => details.kind === 'pokemon' ? details.hp : undefined;
const attackOf = (card: Card) => Math.max(0, ...(card.content?.attacks ?? []).map(({damage}) => Number.parseInt(String(damage ?? 0), 10) || 0));

export function figuresOf(holdings: readonly Holding[]) {
  const copies = holdings.reduce((sum, {quantity}) => sum + quantity, 0);
  let worth = 0;
  let doublesWorth = 0;
  const pokemon = new Set<number>();
  const artists = new Set<string>();
  let hp = 0;
  let hpCopies = 0;
  for (const {card, quantity} of holdings) {
    const price = marketValue(card);
    worth += price * quantity;
    doublesWorth += price * (quantity - 1);
    for (const {id} of getCardPokemon(card)) pokemon.add(id);
    const artist = getCardArtist(card);
    if (artist) artists.add(artist.id);
    const cardHp = hpOf(card);
    if (cardHp) {
      hp += cardHp * quantity;
      hpCopies += quantity;
    }
  }
  return {
    copies, different: holdings.length, doubles: copies - holdings.length, sets: new Set(holdings.map(({card}) => card.setId)).size,
    pokemon: pokemon.size, artists: artists.size,
    averageWorth: copies ? worth / copies : 0, doublesWorth, averageHp: hpCopies ? Math.round(hp / hpCopies) : null,
  };
}

/** Copies of Pokémon cards. A card of two types counts as the first one, so the parts add up to all of them. */
export function pokemonBy(holdings: readonly Holding[], mode: 'type' | 'stage'): Count[] {
  const colorOf = mode === 'type' ? typeColors : stageColors;
  return counted(holdings.filter(isPokemon), ({card: {details}}) => mode === 'type' ? details.energy?.split(' / ')[0] : details.stage, quantityOf)
    .map(([id, count]) => ({id, name: id, count, color: colorOf[id] ?? chartRest}));
}

export type CardMode = 'kind' | 'rarity' | 'finish' | 'condition';

export function cardsBy(holdings: readonly Holding[], entries: readonly OwnedEntry[], mode: CardMode): Count[] {
  if (mode === 'kind') {
    return counted(holdings, ({card}) => card.details.kind, quantityOf)
      .map(([id, count]) => ({id, count, name: kindNames[id as keyof typeof kindNames], color: kindColors[id as keyof typeof kindColors]}));
  }
  if (mode === 'rarity') {
    // The catalog says None where the card has no rarity.
    const groups = counted(holdings, ({card: {rarity}}) => rarity === 'None' ? undefined : rarity, quantityOf);
    const top = groups.slice(0, maxGroups).map(([id, count]) => ({id, name: id, count, color: rarityColor(id)}));
    const rest = holdings.reduce((sum, {quantity}) => sum + quantity, 0) - top.reduce((sum, {count}) => sum + count, 0);
    return rest > 0 ? [...top, {id: 'rest', name: 'Other', count: rest, color: chartRest}] : top;
  }
  const counts = new Map(counted(entries, (entry) => mode === 'finish' ? entry.variant : entry.condition, quantityOf));
  // Condition goes from the best to the worst.
  if (mode === 'condition') return conditions.flatMap((id) => counts.has(id) ? {id, name: id, count: counts.get(id)!, color: conditionColors[id]} : []);
  return variants.flatMap((id) => counts.has(id) ? {id, name: variantLabels[id], count: counts.get(id)!, color: finishColors[id]} : [])
    .sort((a, b) => b.count - a.count);
}

export function priceBars(holdings: readonly Holding[]) {
  return ranges(priceSteps, 0, holdings, (card) => marketValue(card) / crown);
}

export function hpBars(holdings: readonly Holding[]) {
  return ranges(hpSteps, 10, holdings, hpOf);
}

/** Every year from the oldest card to the newest one, the empty ones too. */
export function yearBars(holdings: readonly Holding[]): Bar[] {
  const years = new Map(counted(holdings, ({card}) => card.details.released?.slice(0, 4), quantityOf));
  if (years.size === 0) return [];
  const known = [...years.keys()].map(Number);
  const first = Math.min(...known);
  return Array.from({length: Math.max(...known) - first + 1}, (_, index) => ({label: String(first + index), count: years.get(String(first + index)) ?? 0}));
}

export type Region = {name: string; count: number; total: number};

/** Pokémon the catalog has a card of, by the region they come from. */
const species = pokemonSpecies.filter(({id, region}) => region && getPokemonCards(id).length > 0);

export function dexOf(holdings: readonly Holding[]) {
  const owned = new Set(holdings.flatMap(({card}) => getCardPokemon(card).map(({id}) => id)));
  const regions = new Map<string, Region>();
  for (const {id, region} of species) {
    const known = regions.get(region!) ?? {name: region!, count: 0, total: 0};
    known.total += 1;
    if (owned.has(id)) known.count += 1;
    regions.set(region!, known);
  }
  const list = [...regions.values()];
  return {regions: list, count: list.reduce((sum, {count}) => sum + count, 0), total: species.length};
}

export type CardRecord = {label: string; card: Card; amount: string};

/** One card for each record, the more valuable one of equal cards. */
export function recordsOf(holdings: readonly Holding[]): CardRecord[] {
  const ranked = [...holdings].sort((a, b) => marketValue(b.card) - marketValue(a.card));
  function best(label: string, valueOf: (holding: Holding) => number, text: (value: number) => string, least = 1): CardRecord[] {
    let winner: Holding | undefined;
    for (const holding of ranked) if (!winner || valueOf(holding) > valueOf(winner)) winner = holding;
    return winner && valueOf(winner) >= least ? [{label, card: winner.card, amount: text(valueOf(winner))}] : [];
  }
  return [
    ...best('Highest HP', ({card}) => hpOf(card) ?? 0, (hp) => `${hp} HP`),
    ...best('Strongest attack', ({card}) => attackOf(card), String),
    ...best('Most copies', quantityOf, (count) => `×${count}`, 2),
  ];
}

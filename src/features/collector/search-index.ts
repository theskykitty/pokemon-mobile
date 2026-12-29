import { cards, type Card } from '@/features/collection/data';
import { catalogArtists, pokemonSpecies, type CatalogArtist, type PokemonSpecies } from '@/features/collection/catalog-entities';
import { expansions, type Expansion } from '@/features/expansions/sets';

export function normalizeSearch(value: string) {
  return value.toLowerCase().normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/['’‘.]/g, '')
    .replace(/♀/g, ' f').replace(/♂/g, ' m')
    .replace(/[^\p{L}\p{N}/]+/gu, ' ')
    .replace(/\s*\/\s*/g, '/')
    .replace(/\b([a-z]*)0+(?=\d)/g, '$1')
    .trim();
}

const expansionById = new Map(expansions.map((expansion) => [expansion.catalogId, expansion]));
const cardIndex = cards.map((card) => {
  const set = expansionById.get(card.setId);
  const name = normalizeSearch(card.name);
  const number = normalizeSearch(card.number);
  return {
    card, name, number, shortNumber: number.split('/')[0], words: name.split(' '),
    fields: [name, number, normalizeSearch(set?.name ?? card.set), normalizeSearch(set?.code ?? ''),
      normalizeSearch(card.setId), normalizeSearch(card.illustrator ?? ''), normalizeSearch(card.rarity ?? '')],
  };
});

const setIndex = expansions.map((value) => ({value, fields: [value.name, value.code, value.catalogId, value.era].map(normalizeSearch)}));
const pokemonIndex = pokemonSpecies.map((value) => ({value, fields: [value.name, value.slug, `dex ${value.id}`, `pokedex ${value.id}`].map(normalizeSearch)}));
const artistIndex = catalogArtists.map((value) => ({value, fields: [normalizeSearch(value.name)]}));

type Ranked<T> = {value: T; score: number};

function match(field: string, query: string) {
  if (!field.includes(query)) return 0;
  if (field === query) return 4;
  if (field.startsWith(`${query} `)) return 3;
  if (field.split(' ').some((word) => word.startsWith(query))) return 2;
  return 1;
}

function matchesTerms(fields: readonly string[], terms: readonly string[]) {
  return terms.every((term) => fields.some((field) => field.includes(term)));
}

// Adjacent transpositions count as one edit, so names like “Pikahcu” still match.
function editDistance(query: string, candidate: string) {
  let previousPrevious: number[] = [];
  let previous = Array.from({length: candidate.length + 1}, (_, column) => column);
  for (let row = 1; row <= query.length; row++) {
    const current = [row];
    for (let column = 1; column <= candidate.length; column++) {
      const same = query[row - 1] === candidate[column - 1];
      const transpose = row > 1 && column > 1 && query[row - 1] === candidate[column - 2] && query[row - 2] === candidate[column - 1];
      current[column] = Math.min(previous[column] + 1, current[column - 1] + 1,
        previous[column - 1] + (same ? 0 : 1), transpose ? previousPrevious[column - 2] + 1 : Infinity);
    }
    previousPrevious = previous;
    previous = current;
  }
  return previous[candidate.length];
}

function createTypoMatcher() {
  const cache = new Map<string, number>();
  return function typoCost(term: string, word: string) {
    if (term.length < 3 || /[\d/]/.test(term)) return Infinity;
    const limit = term.length >= 7 ? 2 : 1;
    if (word.length < term.length - limit) return Infinity;
    const key = `${term}:${word}`;
    const cached = cache.get(key);
    if (cached !== undefined) return cached;
    let best = Infinity;
    for (let length = term.length - limit; length <= Math.min(word.length, term.length + limit); length++) {
      const edits = editDistance(term, word.slice(0, length));
      if (edits <= limit) best = Math.min(best, edits);
    }
    cache.set(key, best);
    return best;
  };
}

type TypoMatcher = ReturnType<typeof createTypoMatcher>;

function rankGroups<T>(index: readonly {value: T; fields: string[]}[], query: string, terms: string[], typoCost: TypoMatcher): Ranked<T>[] {
  const results: Ranked<T>[] = [];
  for (const {value, fields} of index) {
    const relevance = Math.max(...fields.map((field) => match(field, query)));
    if (relevance || matchesTerms(fields, terms)) {
      results.push({value, score: 18 + relevance * 8});
      continue;
    }
    const words = fields[0].split(' ');
    const missing = terms.filter((term) => !fields[0].includes(term));
    const cost = missing.reduce((sum, term) => sum + Math.min(...words.map((word) => typoCost(term, word))), 0);
    if (cost <= 2) results.push({value, score: 6 - cost});
  }
  return results.sort((a, b) => b.score - a.score);
}

export function searchCatalog(raw: string) {
  const query = normalizeSearch(raw);
  if (!query) return {cards: [], sets: [], pokemon: [], artists: []};
  const terms = query.split(' ');
  const typoCost = createTypoMatcher();
  const ranked: Ranked<Card>[] = [];
  const fuzzy: Ranked<Card>[] = [];

  for (const {card, name, number, shortNumber, fields, words} of cardIndex) {
    const missing = terms.filter((term) => !fields.some((field) => field.includes(term)));
    const exactNumber = terms.some((term) => term === number || term === shortNumber);
    if (missing.length) {
      const cost = missing.reduce((sum, term) => sum + Math.min(...words.map((word) => typoCost(term, word))), 0);
      if (cost <= 2) fuzzy.push({value: card, score: (exactNumber ? 10 : 0) - cost});
      continue;
    }
    const nameTerms = terms.filter((term) => term !== number && term !== shortNumber);
    const numberWithName = exactNumber && nameTerms.length && matchesTerms([name], nameTerms);
    const numberWithSet = exactNumber && nameTerms.length && matchesTerms(fields.slice(2, 5), nameTerms);
    const score = numberWithName ? 100 : numberWithSet ? 92 : Math.max(match(name, query) * 18, exactNumber ? 56 : 0,
      match(fields[2], query) * 5, match(fields[3], query) * 5, match(fields[5], query) * 5, 1);
    ranked.push({value: card, score});
  }

  return {
    cards: [...ranked.sort((a, b) => b.score - a.score), ...fuzzy.sort((a, b) => b.score - a.score)].map(({value}) => value),
    sets: query.length > 1 ? rankGroups<Expansion>(setIndex, query, terms, typoCost) : [],
    pokemon: query.length > 1 ? rankGroups<PokemonSpecies>(pokemonIndex, query, terms, typoCost) : [],
    artists: query.length > 1 ? rankGroups<CatalogArtist>(artistIndex, query, terms, typoCost) : [],
  };
}

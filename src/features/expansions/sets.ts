import { catalogSets, getSetCards, type Card, type Variant } from '@/features/collection/data';

export type Expansion = {
  id: string;
  catalogId: string;
  name: string;
  era: string;
  date: string;
  year: number;
  logo?: number | {uri: string};
  cover?: Card['image'];
  code: string;
  printed: number;
  total: number;
  secret?: number;
  variants?: number;
  additional?: number;
};

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
});

const originalSets: Partial<Record<string, {id: string; code: string; logo?: number}>> = {
  me01: {id: 'mega-evolution', code: 'MEG', logo: require('@/assets/sets/mega-evolution.png')},
  me02: {id: 'phantasmal-flames', code: 'PFL', logo: require('@/assets/sets/phantasmal-flames.png')},
  'me02.5': {id: 'ascended-heroes', code: 'ASC', logo: require('@/assets/sets/ascended-heroes.png')},
  me03: {id: 'perfect-order', code: 'POR', logo: require('@/assets/sets/perfect-order.png')},
  me04: {id: 'chaos-rising', code: 'CRI'},
  me05: {id: 'pitch-black', code: 'PBL'},
  me06: {id: 'delta-reign', code: 'DLR', logo: require('@/assets/sets/delta-reign.png')},
  '30th': {id: '30th', code: '30TH', logo: require('@/assets/sets/30th-celebration-logo.png')},
  '30th-c': {id: '30th-c', code: '30TH-C', logo: require('@/assets/sets/30th-classic-collection-logo.png')},
  mee: {id: 'mee', code: 'MEE', logo: require('@/assets/sets/mega-evolution-energy.png')},
  mep: {id: 'mep', code: 'MEP', logo: require('@/assets/sets/mega-evolution-promos.png')},
  'sv03.5': {id: '151', code: 'MEW'},
  'sv08.5': {id: 'prismatic-evolutions', code: 'PRE'},
  sv09: {id: 'journey-together', code: 'JTG'},
  swsh12: {id: 'silver-tempest', code: 'SIT'},
  'swsh12.5': {id: 'crown-zenith', code: 'CRZ'},
};

const parentLogoSets: Partial<Record<string, string>> = {
  swsh12tg: 'swsh12',
  'swsh12.5gg': 'swsh12.5',
};

export const expansions: readonly Expansion[] = [...catalogSets]
  .sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''))
  .map((set) => {
    const original = originalSets[set.id];
    const printed = set.printed || set.total;
    const cards = getSetCards(set.id);
    const variants = cards.reduce((sum, card) => sum + card.variants.length, 0);
    const logo = set.logo ?? catalogSets.find(({id}) => id === parentLogoSets[set.id])?.logo;
    return {
      id: original?.id ?? set.id,
      catalogId: set.id,
      name: set.name,
      era: set.era,
      date: set.releaseDate ? dateFormat.format(new Date(set.releaseDate)) : 'Release date unavailable',
      year: set.releaseDate ? Number(set.releaseDate.slice(0, 4)) : 0,
      logo: original?.logo ?? (logo ? {uri: `${logo}.webp`} : undefined),
      cover: (cards.find((card) => card.image && card.rarity === 'Illustration rare')
        ?? cards.find(({image}) => image))?.image,
      code: original?.code ?? set.id.toUpperCase(),
      printed,
      total: set.total,
      secret: set.total > printed ? set.total - printed : undefined,
      // Without more variants than cards a master set would be the same as a complete one.
      variants: variants > set.total ? variants : undefined,
    };
  });

export type Filters = {
  ownership?: 'Owned' | 'Missing';
  variant?: Variant;
  rarity?: string;
  sort: 'number' | 'name' | 'price';
};

export const defaultFilters: Filters = {sort: 'number'};

export type Goal = 'Complete set' | 'Master set';

export function cardNumber(number: string) {
  return number.split('/')[0].trim();
}

export const conditions = [
  'Mint',
  'Near Mint',
  'Lightly Played',
  'Moderately Played',
  'Heavily Played',
  'Damaged',
] as const;

/** Finishes a card can be pulled in, in the order they are offered. The patterns replace or join the plain reverse holo in some sets. */
export const variants = [
  'Normal', 'Holofoil', 'Reverse Holofoil', 'Energy Reverse', 'Poke Ball Reverse', 'Master Ball Reverse', 'Love Ball Reverse',
  'Friend Ball Reverse', 'Quick Ball Reverse', 'Dusk Ball Reverse', 'Team Rocket Reverse',
] as const;

export const variantLabels: Record<(typeof variants)[number], string> = {
  Normal: 'Normal', Holofoil: 'Holofoil', 'Reverse Holofoil': 'Reverse holo', 'Energy Reverse': 'Energy',
  'Poke Ball Reverse': 'Poké Ball', 'Master Ball Reverse': 'Master Ball', 'Love Ball Reverse': 'Love Ball',
  'Friend Ball Reverse': 'Friend Ball', 'Quick Ball Reverse': 'Quick Ball', 'Dusk Ball Reverse': 'Dusk Ball',
  'Team Rocket Reverse': 'Team Rocket',
};

export type Condition = (typeof conditions)[number];
export type Variant = (typeof variants)[number];

type PrintDetails = {
  kind: 'pokemon' | 'trainer' | 'energy' | 'other';
  released?: string;
  regulationMark?: string;
  cameos?: readonly string[];
  energy?: string;
  hp?: number;
  stage?: string;
  nationalNumber?: number;
  nationalNumbers?: readonly number[];
  subtype?: string;
};

type CardContent = {
  flavor?: string;
  effect?: string;
  abilities?: readonly {name: string; type?: string; effect?: string}[];
  attacks?: readonly {name: string; cost?: readonly string[]; damage?: string | number; effect?: string}[];
};

type CatalogCard = {
  id: string;
  setId: string;
  name: string;
  number: string;
  printed: boolean;
  details: PrintDetails;
  rarity?: string;
  illustrator?: string;
  variants: readonly Variant[];
  imageBase?: string;
  imageUrl?: string;
  content?: CardContent;
};

export type CatalogSet = {
  id: string;
  name: string;
  era: string;
  releaseDate: string | null;
  logo: string | null;
  symbol: string | null;
  printed: number;
  total: number;
};

type Artwork = number | {uri: string};

export type Card = Omit<CatalogCard, 'imageBase' | 'imageUrl'> & {
  set: string;
  image?: Artwork;
  fullImage?: Artwork;
  relatedCardIds?: readonly string[];
  marketPriceHalere?: number;
};

const snapshot = require('./catalog.json') as {
  sets: readonly CatalogSet[];
  cards: readonly CatalogCard[];
};

export const catalogSets = snapshot.sets;
const setsById = new Map(catalogSets.map((set) => [set.id, set]));

const localArtwork: Partial<Record<string, number>> = {
  nessa: require('@/assets/cards/nessa.webp'),
  iris: require('@/assets/cards/iris.webp'),
  'ampharos-090': require('@/assets/cards/ampharos.webp'),
  'ampharos-029': require('@/assets/cards/ampharos-other-printing.webp'),
  goldeen: require('@/assets/cards/goldeen.webp'),
  spinarak: require('@/assets/cards/spinarak.webp'),
  ariados: require('@/assets/cards/ariados.webp'),
  shaymin: require('@/assets/cards/shaymin.webp'),
  snivy: require('@/assets/cards/snivy.webp'),
  servine: require('@/assets/cards/servine.webp'),
  serperior: require('@/assets/cards/serperior.webp'),
  'sylveon-ex-071': require('@/assets/cards/sylveon-ex.webp'),
};

const samplePrices: Partial<Record<string, number>> = {nessa: 3821, iris: 12424, 'ampharos-090': 9833, goldeen: 12086};
const extraCatalogFinishes: Partial<Record<string, readonly Variant[]>> = {
  'sv03.5-001': ['Reverse Holofoil'],
  'sv03.5-085': ['Reverse Holofoil'],
};
const sameSetPrints = new Map<string, string[]>();

for (const card of snapshot.cards) {
  const name = `${card.setId}:${card.name}`;
  const group = sameSetPrints.get(name);
  if (group) group.push(card.id);
  else sameSetPrints.set(name, [card.id]);
}

export const cards: readonly Card[] = snapshot.cards.map(({imageBase, imageUrl, ...card}) => {
  const artwork = localArtwork[card.id] ?? (imageUrl ? {uri: imageUrl} : undefined);
  const extraFinishes = extraCatalogFinishes[card.id];
  const printings = sameSetPrints.get(`${card.setId}:${card.name}`);
  const details = card.id === 'ampharos-090' ? {...card.details, cameos: ['Mareep']} : card.details;
  return {
    ...card,
    variants: extraFinishes ? [...new Set([...card.variants, ...extraFinishes])] : card.variants,
    details,
    set: setsById.get(card.setId)?.name ?? card.setId,
    image: artwork ?? (imageBase ? {uri: `${imageBase}/low.webp`} : undefined),
    fullImage: artwork ?? (imageBase ? {uri: `${imageBase}/high.webp`} : undefined),
    relatedCardIds: printings && printings.length > 1 ? printings.filter((id) => id !== card.id) : undefined,
    marketPriceHalere: samplePrices[card.id],
  };
});

const cardsById = new Map(cards.map((card) => [card.id, card]));
const cardsBySet = new Map<string, Card[]>();

for (const card of cards) {
  const group = cardsBySet.get(card.setId);
  if (group) group.push(card);
  else cardsBySet.set(card.setId, [card]);
}

export function getCard(id: string) {
  return cardsById.get(id);
}

export function getSetCards(setId: string): readonly Card[] {
  return cardsBySet.get(setId) ?? [];
}

const currency = new Intl.NumberFormat('cs-CZ', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatPrice(halere: number) {
  return `${currency.format(halere / 100)}\u00A0Kč`;
}

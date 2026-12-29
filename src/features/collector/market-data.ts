import type { Card } from '@/features/collection/data';

const hour = 60 * 60 * 1000;
const day = 24 * hour;
const snapshot = Date.UTC(2026, 11, 15, 12);

export const marketRanges = [
  {key: '1D', label: 'Past day', days: 1},
  {key: '1W', label: 'Past week', days: 7},
  {key: '1M', label: 'Past month', days: 30},
  {key: '1Y', label: 'Past year', days: 365},
] as const;

export const defaultMarketRange = marketRanges[2];
// Every range has the same number of points, so one line can morph into another.
const steps = 36;

export type MarketRange = (typeof marketRanges)[number];
export type MarketPosition = {card: Card; quantity: number};
export type MarketPoint = {time: number; halere: number};

function cardSeed(id: string) {
  let seed = 0;
  for (const char of id) seed = (Math.imul(seed, 31) + char.charCodeAt(0)) >>> 0;
  return seed;
}

function sampleValue(card: Card, seed: number) {
  if (card.marketPriceHalere !== undefined) return card.marketPriceHalere;
  const rarity = card.rarity ?? '';
  if (/special illustration|hyper rare|futuristic|secret rare/i.test(rarity)) return 19000 + seed % 100000;
  if (/illustration|ultra rare|trainer gallery|shiny/i.test(rarity)) return 4500 + seed % 28000;
  if (/double rare|rare holo/i.test(rarity)) return 1300 + seed % 7100;
  if (/rare/i.test(rarity)) return 650 + seed % 2500;
  return 200 + seed % 1100;
}

export function marketValue(card: Card) {
  return sampleValue(card, cardSeed(card.id));
}

function noiseAt(seed: number, step: number) {
  let value = seed ^ Math.imul(step, 0x9e3779b9);
  value = Math.imul(value ^ (value >>> 16), 0x21f0aaad);
  value = Math.imul(value ^ (value >>> 15), 0x735a2d97);
  return ((value ^ (value >>> 15)) >>> 0) / 0x100000000 - 0.5;
}

function priceNoise(seed: number, time: number) {
  const left = Math.floor(time);
  const progress = time - left;
  return (1 - progress) * noiseAt(seed, left) + progress * noiseAt(seed, left + 1) - noiseAt(seed, 0);
}

function priceMovement(seed: number, time: number) {
  const age = Math.max(0, (snapshot - time) / day);
  const drift = ((seed % 47) - 17) / 110;
  const trend = -Math.log1p(age / 12) * drift;
  const swing = 0.09 * priceNoise(seed, age / 9);
  const noise = 0.042 * priceNoise(seed ^ 371, age / 1.5);
  const intraday = 0.026 * priceNoise(seed ^ 479, age * 8);
  return Math.exp(trend + swing + noise + intraday);
}

/** Price of one copy on a day. After the last known one it stays, before the release it is the first one. */
export function marketValueAt(card: Card, time: number) {
  if (time >= snapshot) return marketValue(card);
  const seed = cardSeed(card.id);
  const released = Date.parse(card.details.released ?? '');
  return Math.round(sampleValue(card, seed) * priceMovement(seed, Number.isFinite(released) ? Math.max(time, released) : time));
}

export function marketHistory(positions: readonly MarketPosition[], range: MarketRange): MarketPoint[] {
  const series = positions.map(({card, quantity}) => {
    const seed = cardSeed(card.id);
    const released = Date.parse(card.details.released ?? '');
    return {seed, released, value: sampleValue(card, seed) * quantity};
  });
  const releaseDates = series.map(({released}) => released).filter(Number.isFinite);
  const start = Math.max(snapshot - range.days * day, releaseDates.length ? Math.min(...releaseDates) : 0);
  return Array.from({length: steps + 1}, (_, index) => {
    const time = start + (snapshot - start) * index / steps;
    const halere = series.reduce((sum, {seed, released, value}) => {
      if (time < released) return sum;
      return sum + Math.round(value * priceMovement(seed, time));
    }, 0);
    return {time, halere};
  });
}

const amountFormat = new Intl.NumberFormat('cs-CZ', {maximumFractionDigits: 2});
const priceFormat = new Intl.NumberFormat('cs-CZ', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const changeFormat = new Intl.NumberFormat('cs-CZ', {maximumFractionDigits: 1});
const dateFormat = new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'short', timeZone: 'Europe/Prague'});
const longDateFormat = new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Prague'});
const timeFormat = new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Prague'});

export function marketAmount(halere: number) {
  return amountFormat.format(halere / 100);
}

export function marketPrice(halere: number) {
  return priceFormat.format(halere / 100);
}

export function marketDelta(halere: number) {
  return `${halere < 0 ? '−' : halere > 0 ? '+' : ''}${marketPrice(Math.abs(halere))}\u00a0Kč`;
}

export function marketPercentage(change: number, base: number) {
  return base > 0 ? `${changeFormat.format(Math.abs(change / base * 100))}%` : null;
}

export function marketDate(time: number, range: MarketRange) {
  if (range.key === '1D') return timeFormat.format(time);
  return (range.days >= 365 ? longDateFormat : dateFormat).format(time);
}

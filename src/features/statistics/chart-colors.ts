import { colors, hues, setTones } from '@/design';
import type { Condition, Variant } from '@/features/collection/data';

/** Everything that did not make it among the named parts. */
export const chartRest = hues.rest;
export const saleColor = hues.blue;

const rarityColors: Partial<Record<string, string>> = {
  Common: hues.slate,
  Uncommon: hues.sky,
  Rare: hues.blue,
  'Holo Rare': hues.amber,
  'Double rare': hues.violet,
  'Holo Rare V': hues.fuchsiaDeep,
  'Ultra Rare': hues.pink,
  'Full Art Trainer': hues.fuchsia,
  'Illustration rare': hues.emerald,
  'Special illustration rare': hues.orange,
  'Hyper rare': hues.yellow,
  'Secret Rare': hues.amberDeep,
  'Mega Hyper Rare': hues.gold,
  Promo: hues.slateDeep,
  'Pikachu Rare': hues.lemon,
  'Holo Rare VSTAR': hues.tealDeep,
  'Holo Rare VMAX': hues.rose,
  'ACE SPEC Rare': hues.pinkDeep,
  'Radiant Rare': hues.cyan,
  'Mega Attack Rare': hues.red,
  'RGB Rare': hues.green,
  'Futuristic Rare': hues.indigo,
};

/** A set keeps its color everywhere, picked by its logo. */
export const setColor = (id: string) => setTones[id]?.main ?? colors.ink;
export const rarityColor = (rarity: string) => rarityColors[rarity] ?? hues.teal;

export const typeColors: Partial<Record<string, string>> = {
  Grass: hues.green,
  Fire: hues.red,
  Water: hues.sky,
  Lightning: hues.yellow,
  Psychic: hues.purple,
  Fighting: hues.orangeDeep,
  Darkness: hues.slateDeep,
  Metal: hues.silver,
  Dragon: hues.goldDeep,
  Fairy: hues.pink,
  Colorless: hues.tan,
};
export const stageColors: Partial<Record<string, string>> = {
  Basic: hues.sky, 'Stage 1': hues.blue, 'Stage 2': hues.violet, VSTAR: hues.yellow, VMAX: hues.rose, BREAK: hues.gold,
};
export const kindColors = {pokemon: hues.orange, trainer: hues.blue, energy: hues.yellow, other: hues.slate};
export const conditionColors: Record<Condition, string> = {
  Mint: hues.teal, 'Near Mint': hues.green, 'Lightly Played': hues.yellow, 'Moderately Played': hues.orange, 'Heavily Played': hues.red, Damaged: hues.wineDeep,
};
export const finishColors: Record<Variant, string> = {
  Normal: hues.slate, Holofoil: hues.blue, 'Reverse Holofoil': hues.fuchsia, 'Energy Reverse': hues.yellow, 'Poke Ball Reverse': hues.red,
  'Master Ball Reverse': hues.violet, 'Love Ball Reverse': hues.pink, 'Friend Ball Reverse': hues.green, 'Quick Ball Reverse': hues.sky,
  'Dusk Ball Reverse': hues.greenDeep, 'Team Rocket Reverse': hues.wineDeep,
};
export const barColors = {price: hues.blue, hp: hues.orange, year: hues.violet, dex: hues.red};

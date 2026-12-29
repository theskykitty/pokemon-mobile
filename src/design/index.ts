import { StyleSheet, type TextStyle } from 'react-native';

import tokens from './tokens.json';

/**
 * The one source of the look of the app. Every value lives in tokens.json, nothing outside this folder may write
 * a color, a text size, a radius or a gap by hand (npm run lint checks it). Browse and edit it at /components on the web.
 */
export const colors = tokens.colors;
/** Saturated colors for charts. Never for text. */
export const hues = tokens.hues;
/** Each set in the colors of its logo: `main` for rings and charts, `glow` for the light behind its pages. */
export const setTones: Partial<Record<string, {main: string; glow: string}>> = tokens.sets;
/** Pokémon types, dark enough for small text on white. */
export const typeInk: Partial<Record<string, string>> = tokens.types;
export const conditionTones = tokens.conditions;
export const rarityTones = tokens.rarity;
export const shadows = tokens.shadows;

type Weight = keyof typeof tokens.fonts;
type TextName = keyof typeof tokens.text;
type FontStyle = Required<Pick<TextStyle, 'fontFamily' | 'fontSize' | 'lineHeight' | 'letterSpacing'>>;

const textNames = Object.keys(tokens.text) as TextName[];

function eachText<Style>(make: (style: FontStyle, name: TextName) => Style) {
  return Object.fromEntries(textNames.map((name) => {
    const {font, size, line, tracking} = tokens.text[name];
    return [name, make({fontFamily: tokens.fonts[font as Weight], fontSize: size, lineHeight: line, letterSpacing: tracking}, name)];
  })) as Record<TextName, Style>;
}

const quiet: readonly TextName[] = ['meta', 'tiny'];

/** Finished text styles with their color. */
export const type = StyleSheet.create(eachText((style, name) => ({...style, color: quiet.includes(name) ? colors.muted : colors.ink})));

/** Everything that is not a color. `ds.font` is a text style without its color, for text that sets its own. */
export const ds = {
  font: eachText((style) => style),
  /** Fields leave the line height out, Android would cut the text. */
  input: {fontFamily: tokens.fonts.medium, fontSize: tokens.text.body.size},
  inputStrong: {fontFamily: tokens.fonts.semibold, fontSize: tokens.text.button.size},
  family: tokens.fonts,
  space: tokens.space,
  radius: tokens.radius,
  icon: tokens.icon,
  size: tokens.size,
  /** Durations in milliseconds. */
  motion: tokens.motion,
} as const;

/** Gain and loss. Text is darker than the same color in a line or a fill, so both can be read and still shine. */
export const toneFor = (change: number) => change > 0 ? colors.positive : change < 0 ? colors.negative : colors.muted;
export const glowFor = (change: number) => change > 0 ? colors.positiveGlow : change < 0 ? colors.negativeGlow : colors.soft;
export const tintFor = (change: number) => change > 0 ? colors.positiveTint : change < 0 ? colors.negativeTint : colors.surface;

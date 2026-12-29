
import { colors } from '@/design';
/** Surfaces of the card detail. They let the card's colors behind them through. */
export const glass = {backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.glassEdge} as const;
/** Whiter, for the facts that should stand out from the page. */
export const brightGlass = {backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: colors.white} as const;
export const glassLine = colors.glassLine;

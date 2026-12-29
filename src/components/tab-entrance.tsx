import { createContext, useCallback, useContext, useLayoutEffect, type ReactNode } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue, type WithTimingConfig } from 'react-native-reanimated';

import { ds } from '@/design';

import { easeOut } from './collector-motion';
import { useReturning } from './page-stack';

const Entrance = createContext<SharedValue<number> | null>(null);
const ActiveTab = createContext<string | undefined>(undefined);

const maxSteps = 8;
const stepMs = 45;
const itemMs = 380;
const totalMs = maxSteps * stepMs + itemMs;
const rise = 14;

/** Reveals the TabEntrance sections inside it from top to bottom, once per visit. */
export function PageEntrance({active = true, children}: {active?: boolean; children: ReactNode}) {
  const reduced = useReducedMotion();
  const returning = useReturning();
  const progress = useSharedValue(reduced || returning ? 1 : 0);
  useLayoutEffect(() => {
    if (reduced) progress.set(1);
    // A tab hides its sections as it leaves, so the next visit never flashes the finished page first.
    else progress.set(active ? withTiming(1, {duration: totalMs, easing: Easing.linear}) : 0);
  }, [active, progress, reduced]);
  return <Entrance.Provider value={progress}>{children}</Entrance.Provider>;
}

/** The same reveal as when a page opens. */
const revealMotion: WithTimingConfig = {duration: totalMs, easing: Easing.linear};
export const fadeMotion: WithTimingConfig = {duration: ds.motion.state, easing: easeOut};

/**
 * Brings the rows of a list in again after its tab is switched. The list itself stays mounted, so rows
 * that only arrive by scrolling find the motion finished. Call `hide` right before the switch, then the
 * new rows never flash first. `pending` waits for rows that are still being prepared.
 */
export function useSwitchMotion(value: string, motion = revealMotion, pending = false) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(1);
  const hide = useCallback(() => { if (!reduced) progress.set(0); }, [progress, reduced]);
  useLayoutEffect(() => {
    if (!pending) progress.set(reduced ? 1 : withTiming(1, motion));
  }, [motion, pending, progress, reduced, value]);
  return {progress, hide};
}

/** Lets the TabEntrance sections inside follow a switch instead of the page. */
export function SwitchEntrance({progress, children}: {progress: SharedValue<number>; children: ReactNode}) {
  return <Entrance.Provider value={progress}>{children}</Entrance.Provider>;
}

export const ActiveTabProvider = ActiveTab.Provider;

export function useIsActiveTab(path: string) {
  return useContext(ActiveTab) === path;
}

/** Tabs stay mounted, so each one follows whether it is the tab on screen. */
export function TabPage({path, children}: {path: string; children: ReactNode}) {
  return <PageEntrance active={useIsActiveTab(path)}>{children}</PageEntrance>;
}

export function TabEntrance({order, fade, style, children}: {
  order: number; fade?: SharedValue<number>; style?: StyleProp<ViewStyle>; children: ReactNode;
}) {
  const progress = useContext(Entrance);
  const delay = Math.min(order, maxSteps) * stepMs;
  const motion = useAnimatedStyle(() => {
    const elapsed = (progress?.get() ?? 1) * totalMs;
    const remaining = (1 - Math.max(0, Math.min(1, (elapsed - delay) / itemMs))) ** 3;
    return {opacity: (1 - remaining) * (fade?.get() ?? 1), transform: [{translateY: remaining * rise}]};
  });
  return <Animated.View style={[style, motion]}>{children}</Animated.View>;
}

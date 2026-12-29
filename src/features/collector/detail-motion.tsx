import { useCallback, useLayoutEffect, type ReactNode } from 'react';
import { StyleSheet, type ViewProps } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { easeOut } from '@/components/collector-motion';
import { useAnnounceLeaving } from '@/components/collector-peek';
import { useReturning } from '@/components/page-stack';

const enterMs = 220;
const leaveMs = 150;
const backdropEnterMs = 280;
const backdropLeaveMs = 220;
const backdropEase = Easing.inOut(Easing.quad);
/** Anything heavy to mount waits for this, so it never lands in the middle of the entrance. */
export const settledMs = backdropEnterMs + 20;

/** 0 is gone, 1 is fully open. Every way of closing runs the entrance backwards. */
export function usePresence(onGone: () => void) {
  const returning = useReturning();
  const announceLeaving = useAnnounceLeaving();
  const presence = useSharedValue(returning ? 1 : 0);
  const backdrop = useSharedValue(returning ? 1 : 0);
  const leaving = useSharedValue(false);
  useLayoutEffect(() => {
    presence.set(withTiming(1, {duration: enterMs, easing: easeOut}));
    backdrop.set(withTiming(1, {duration: backdropEnterMs, easing: backdropEase}));
  }, [backdrop, presence]);
  const leave = useCallback(() => {
    if (leaving.get()) return;
    leaving.set(true);
    announceLeaving();
    presence.set(withTiming(0, {duration: leaveMs, easing: easeOut}));
    // The blur clears last, so the screen underneath comes back gradually.
    backdrop.set(withTiming(0, {duration: backdropLeaveMs, easing: backdropEase}, () => { scheduleOnRN(onGone); }));
  }, [announceLeaving, backdrop, leaving, onGone, presence]);
  return {presence, backdrop, leaving, leave};
}

/** The page moves as one layer, only opacity and position, so it stays smooth on slower phones. */
export function DetailPage({presence, pull, children, ...props}: ViewProps & {
  presence: SharedValue<number>; pull: SharedValue<number>; children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const motion = useAnimatedStyle(() => ({
    opacity: presence.get(),
    transform: [{translateY: reduced ? 0 : 14 * (1 - presence.get()) + pull.get()}],
  }));
  return <Animated.View {...props} style={[styles.page, motion]}>{children}</Animated.View>;
}

/** The card grows into place a touch more than the page around it. */
export function ArtworkEntrance({presence, children}: {presence: SharedValue<number>; children: ReactNode}) {
  const reduced = useReducedMotion();
  const motion = useAnimatedStyle(() => ({transform: [{scale: reduced ? 1 : 0.94 + 0.06 * presence.get()}]}));
  return <Animated.View style={motion}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  page: {flex: 1},
});

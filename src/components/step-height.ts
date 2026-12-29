import { useCallback, useRef } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { ds } from '@/design';

import { drawerEase } from './collector-motion';

/**
 * Moves a sheet between steps of different heights. Put `frame` and `onLayout` on a view that clips the step,
 * swap steps through `change` and let the new step report its natural height to `settle`.
 */
export function useStepHeight() {
  const reduced = useReducedMotion();
  const switching = useRef(false);
  /** From a tap until its change is on screen, so a double tap counts once. */
  const pending = useRef(false);
  const currentHeight = useSharedValue(0);
  const height = useSharedValue(-1);
  // At rest the height is natural, so larger text or a rotated phone can still change it.
  const frame = useAnimatedStyle(() => ({height: height.get() < 0 ? 'auto' : height.get()}));

  function onLayout({nativeEvent}: LayoutChangeEvent) {
    currentHeight.set(nativeEvent.layout.height);
  }

  /** Holds the current height, changes the content and lets settle move to the new height. */
  function change(update: () => void) {
    if (reduced) {
      update();
      return;
    }
    if (pending.current) return;
    pending.current = true;
    const commit = () => {
      pending.current = false;
      switching.current = true;
      update();
    };
    scheduleOnUI(() => {
      'worklet';
      height.set(currentHeight.get());
      scheduleOnRN(commit);
    });
  }

  function settle(natural: number) {
    if (!switching.current) return;
    switching.current = false;
    height.set(withTiming(natural, {duration: ds.motion.resize, easing: drawerEase}, (finished) => {
      if (finished) height.set(-1);
    }));
  }

  const reset = useCallback(() => {
    pending.current = false;
    switching.current = false;
    height.set(-1);
  }, [height]);

  return {frame, onLayout, change, settle, reset};
}

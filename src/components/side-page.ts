import { useCallback, useLayoutEffect, useRef } from 'react';
import { useFocusEffect } from 'expo-router';
import { BackHandler, useWindowDimensions } from 'react-native';
import { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { pageTransitions } from './collector-motion';

const enter = {duration: 290, easing: Easing.bezier(0.23, 0.74, 0.3, 1)};
const exit = {duration: 240, easing: Easing.bezier(0.27, 0.22, 0.4, 1)};
export function useSidePage(onClosed: () => void) {
  const {width} = useWindowDimensions();
  const still = useReducedMotion() || !pageTransitions;
  const progress = useSharedValue(still ? 1 : 0);
  const closing = useRef(false);
  useLayoutEffect(() => {
    if (!still) progress.set(withTiming(1, enter));
  }, [progress, still]);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    if (still) {
      onClosed();
      return;
    }
    progress.set(withTiming(0, exit, (finished) => {
      if (finished) scheduleOnRN(onClosed);
    }));
  }, [onClosed, progress, still]);

  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => subscription.remove();
  }, [close]));

  const slideStyle = useAnimatedStyle(() => ({
    transform: [{translateX: width * (1 - progress.get())}],
  }));
  return {close, slideStyle};
}

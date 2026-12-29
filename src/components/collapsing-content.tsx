import { useLayoutEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { easeOut } from './collector-motion';

export function CollapsingContent({visible, children}: {visible: boolean; children: ReactNode}) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(visible ? 1 : 0);
  const height = useSharedValue(-1);
  useLayoutEffect(() => {
    progress.set(reduced ? (visible ? 1 : 0) : withTiming(visible ? 1 : 0,
      {duration: visible ? 210 : 165, easing: easeOut}));
  }, [progress, reduced, visible]);
  const collapse = useAnimatedStyle(() => {
    const measured = height.get();
    return {
      height: measured < 0 ? (visible ? undefined : 0) : measured * progress.get(),
      opacity: progress.get(),
    };
  });
  return (
    <Animated.View pointerEvents={visible ? 'auto' : 'none'} accessibilityElementsHidden={!visible} aria-hidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      style={[styles.clip, collapse]}>
      <View style={styles.content} onLayout={({nativeEvent}) => height.set(nativeEvent.layout.height)}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: {overflow: 'hidden'},
  content: {flexShrink: 0},
});

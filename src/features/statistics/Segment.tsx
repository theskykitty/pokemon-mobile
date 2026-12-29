import { useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { ds } from '@/design';
import { easeOut } from '@/components/collector-motion';

export const segmentGap = 2;
const motion = {duration: ds.motion.resize, easing: easeOut};

/** One color of a strip, or of a bar when upright. An empty one takes no room, its gap included. */
export function Segment({share, color, upright, style}: {share: number; color: string; upright?: boolean; style?: StyleProp<ViewStyle>}) {
  const reduced = useReducedMotion();
  const size = useSharedValue(share);
  const tone = useSharedValue(color);
  useEffect(() => { size.set(reduced ? share : withTiming(share, motion)); }, [reduced, share, size]);
  useEffect(() => { tone.set(reduced ? color : withTiming(color, motion)); }, [color, reduced, tone]);
  const animated = useAnimatedStyle(() => {
    const shown = size.get() > 0;
    const gap = shown ? segmentGap : 0;
    return {
      flexGrow: size.get(), backgroundColor: tone.get(),
      ...(upright ? {marginBottom: gap} : {marginRight: gap, minWidth: shown ? 3 : 0}),
    };
  });
  return <Animated.View style={[{flexBasis: 0, flexShrink: 1}, style, animated]} />;
}

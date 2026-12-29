import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { colors, ds } from '@/design';

import { easeOut } from './collector-motion';
import { Icon } from './collector-ui';

/** Shows whether an option is chosen. The same circle as under the card variants in Add a copy. */
export function SelectCircle({selected}: {selected: boolean}) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    progress.set(withTiming(selected ? 1 : 0, {duration: reduced ? 0 : 150, easing: easeOut}));
  }, [progress, reduced, selected]);
  const fill = useAnimatedStyle(() => ({opacity: progress.get()}));
  return (
    <View style={styles.circle}>
      <Animated.View style={[styles.fill, fill]}><Icon name="check" size={ds.icon.xs} color={colors.background} /></Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {width: 22, height: 22, borderRadius: ds.radius.full, borderWidth: 2, borderColor: colors.soft, backgroundColor: colors.background},
  fill: {position: 'absolute', top: -2, left: -2, width: 22, height: 22, borderRadius: ds.radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink},
});

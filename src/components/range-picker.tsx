import { useLayoutEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { colors, ds } from '@/design';
import { marketRanges, type MarketRange } from '@/features/collector/market-data';

import { tabMotion, Touch } from './collector-motion';

const pill = 34;

export function RangePicker({value, onChange}: {value: MarketRange; onChange: (range: MarketRange) => void}) {
  const selected = marketRanges.indexOf(value);
  const reduced = useReducedMotion();
  const position = useSharedValue(selected);
  const slot = useSharedValue(0);
  useLayoutEffect(() => {
    position.set(reduced ? selected : withTiming(selected, tabMotion));
  }, [position, reduced, selected]);
  const indicator = useAnimatedStyle(() => ({
    opacity: slot.get() > 0 ? 1 : 0,
    transform: [{translateX: slot.get() * (position.get() + 0.5) - pill / 2}],
  }));
  return (
    <View accessibilityRole="tablist" style={styles.track}
      onLayout={({nativeEvent}) => slot.set(nativeEvent.layout.width / marketRanges.length)}>
      <Animated.View pointerEvents="none" style={[styles.indicator, indicator]} />
      {marketRanges.map((range) => (
        <Touch key={range.key} accessibilityRole="tab" accessibilityLabel={range.label} accessibilityState={{selected: range === value}}
          onPress={() => onChange(range)} style={styles.option}>
          <Text style={[styles.label, range === value && styles.active]}>{range.key}</Text>
        </Touch>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {flexDirection: 'row', width: '100%', maxWidth: 300, alignSelf: 'center'},
  indicator: {position: 'absolute', left: 0, top: (44 - pill) / 2, width: pill, height: pill, borderRadius: pill / 2, backgroundColor: colors.tint},
  option: {flex: 1, height: ds.size.touch, alignItems: 'center', justifyContent: 'center'},
  label: {...ds.font.metaStrong, color: colors.muted},
  active: {color: colors.ink},
});

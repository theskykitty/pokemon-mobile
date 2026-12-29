import { useLayoutEffect } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { colors, ds, shadows } from '@/design';

import { tabMotion, Touch } from './collector-motion';
import { Icon } from './collector-ui';

type TabOption<Value extends string> = {
  value: Value;
  label: string;
  icon?: string;
  tint?: string;
};

export function SegmentedTabs<Value extends string>({options, value, onChange, style}: {
  options: readonly TabOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const selected = options.findIndex((option) => option.value === value);
  const reducedMotion = useReducedMotion();
  const position = useSharedValue(Math.max(0, selected));
  const trackWidth = useSharedValue(0);
  const count = options.length;

  useLayoutEffect(() => {
    if (selected < 0) return;
    position.set(reducedMotion ? selected : withTiming(selected, tabMotion));
  }, [position, reducedMotion, selected]);

  const indicator = useAnimatedStyle(() => {
    const width = count ? trackWidth.get() / count : 0;
    return {
      width: Math.max(0, width - 2),
      opacity: width > 0 && selected >= 0 ? 1 : 0,
      transform: [{translateX: Math.max(0, Math.min(count - 1, position.get())) * width}],
    };
  });

  return (
    <View accessibilityRole="tablist" style={[styles.track, style]}>
      <View style={styles.options} onLayout={({nativeEvent}) => trackWidth.set(nativeEvent.layout.width)}>
        <Animated.View pointerEvents="none" style={[styles.indicator, indicator]} />
        {options.map((option) => {
          const active = option.value === value;
          return (
            <Touch key={option.value} accessibilityRole="tab" accessibilityLabel={option.label}
              accessibilityState={{selected: active}} aria-selected={active}
              onPress={() => onChange(option.value)} style={styles.option}>
              {option.icon && <Icon name={option.icon} size={ds.icon.sm} color={active ? option.tint ?? colors.ink : colors.muted} />}
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}
                style={[styles.label, active && {color: option.tint ?? colors.ink}]}>{option.label}</Text>
            </Touch>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {alignSelf: 'stretch', minWidth: 0, borderRadius: ds.radius.full, padding: ds.space.xxs, backgroundColor: colors.surface},
  options: {minWidth: 0, flexDirection: 'row', position: 'relative'},
  option: {flex: 1, minWidth: 0, minHeight: 32, paddingHorizontal: ds.space.xxs, flexDirection: 'row', gap: ds.space.xxs, alignItems: 'center', justifyContent: 'center', borderRadius: ds.radius.full},
  indicator: {position: 'absolute', top: 0, bottom: 0, left: 1, borderRadius: ds.radius.full, backgroundColor: colors.background, boxShadow: shadows.control},
  label: {...ds.font.label, flexShrink: 1, color: colors.muted},
});

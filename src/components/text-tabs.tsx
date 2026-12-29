import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { colors, ds, type } from '@/design';

import { tabMotion, Touch } from './collector-motion';

type Option<Value extends string> = {value: Value; label: string};

function Tab({label, active, onPress}: {label: string; active: boolean; onPress: () => void}) {
  const selected = useSharedValue(active ? 1 : 0);
  useEffect(() => { selected.set(withTiming(active ? 1 : 0, tabMotion)); }, [active, selected]);
  const tone = useAnimatedStyle(() => ({color: interpolateColor(selected.get(), [0, 1], [colors.muted, colors.ink])}));
  return (
    <Touch accessibilityRole="tab" accessibilityState={{selected: active}} onPress={onPress} style={styles.tab}>
      <Animated.Text style={[type.section, tone]}>{label}</Animated.Text>
    </Touch>
  );
}

export function TextTabs<Value extends string>({options, value, onChange}: {
  options: readonly Option<Value>[]; value: Value; onChange: (value: Value) => void;
}) {
  return (
    <View accessibilityRole="tablist" style={styles.tabs}>
      {options.map((option) => <Tab key={option.value} label={option.label} active={option.value === value}
        onPress={() => onChange(option.value)} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: {flexDirection: 'row', gap: ds.space.xl},
  tab: {minHeight: ds.size.touch, justifyContent: 'center'},
});

import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Touch } from '@/components/collector-motion';
import { colors, ds, type } from '@/design';

const slop = {top: 6, bottom: 6};

/** Two views of the same numbers, a small switch beside or above them. */
export function TogglePills<Value extends string>({options, value, onChange, style}: {
  options: readonly {value: Value; label: string}[]; value: Value; onChange: (value: Value) => void; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View accessibilityRole="tablist" style={[styles.pills, style]}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Touch key={option.value} accessibilityRole="tab" accessibilityState={{selected: active}} aria-selected={active} hitSlop={slop}
            onPress={() => onChange(option.value)} style={[styles.pill, active && styles.active]}>
            <Text style={[type.secondary, !active && styles.idle]}>{option.label}</Text>
          </Touch>
        );
      })}
    </View>
  );
}

/** Space around the word inside a pill. */
export const pillPadding = 10;

const styles = StyleSheet.create({
  pills: {flexDirection: 'row', flexWrap: 'wrap'},
  pill: {minHeight: 32, borderRadius: ds.radius.full, paddingHorizontal: pillPadding, justifyContent: 'center'},
  active: {backgroundColor: colors.selected},
  idle: {color: colors.muted},
});

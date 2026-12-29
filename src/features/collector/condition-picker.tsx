import { useState } from 'react';
import { Keyboard, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { ds } from '@/design';
import { easeOut, Touch } from '@/components/collector-motion';
import { sheetPadding } from '@/components/collector-ui';
import { conditions, type Condition } from '@/features/collection/data';

import { conditionBadges } from './condition-badge';

const height = 54;
const minGap = 6;

/** One wide block with the chosen condition. A tap shrinks it into its circle and uncovers the others, choosing one spreads it back over them. */
export function ConditionPicker({value, onChange, width: ownWidth}: {
  value: Condition; onChange: (condition: Condition) => void; /** Fills a sheet when left out. */ width?: number;
}) {
  const {width: windowWidth} = useWindowDimensions();
  const width = ownWidth ?? windowWidth - sheetPadding * 2;
  const circle = Math.min(height, (width - minGap * (conditions.length - 1)) / conditions.length);
  const step = (width - circle) / (conditions.length - 1);
  const [open, setOpen] = useState(false);
  const spread = useSharedValue(1);
  const reduced = useReducedMotion();

  function press(condition: Condition) {
    Keyboard.dismiss();
    if (open) onChange(condition);
    spread.set(reduced ? (open ? 1 : 0) : withTiming(open ? 1 : 0, {duration: ds.motion.resize, easing: easeOut}));
    setOpen(!open);
  }

  return (
    <View accessibilityRole={open ? 'radiogroup' : undefined} accessibilityLabel={open ? 'Condition' : undefined} style={styles.row}>
      {conditions.map((condition, index) => <ConditionCircle key={condition} condition={condition} left={index * step} circle={circle} width={width}
        spread={spread} selected={condition === value} open={open} onPress={() => press(condition)} />)}
    </View>
  );
}

function ConditionCircle({condition, left, circle, width, spread, selected, open, onPress}: {
  condition: Condition; left: number; circle: number; width: number; spread: SharedValue<number>;
  selected: boolean; open: boolean; onPress: () => void;
}) {
  const {short, fill, ink} = conditionBadges[condition];
  const reachable = open || selected;
  const shape = useAnimatedStyle(() => {
    const amount = selected ? spread.get() : 0;
    const size = interpolate(amount, [0, 1], [circle, height]);
    return {
      left: interpolate(amount, [0, 1], [left, 0]),
      top: (height - size) / 2,
      width: interpolate(amount, [0, 1], [circle, width]),
      height: size,
      borderRadius: interpolate(amount, [0, 1], [circle / 2, 20]),
      // Fully covered by the chosen one, hidden so that nothing shows at its rounded corners.
      opacity: selected || spread.get() < 1 ? 1 : 0,
    };
  });
  const name = useAnimatedStyle(() => ({opacity: selected ? spread.get() : 0}));
  const letters = useAnimatedStyle(() => ({opacity: selected ? 1 - spread.get() : 1}));
  const ring = useAnimatedStyle(() => ({opacity: selected ? 1 - spread.get() : 0}));

  return (
    <Animated.View pointerEvents={reachable ? 'auto' : 'none'} accessibilityElementsHidden={!reachable}
      importantForAccessibility={reachable ? 'auto' : 'no-hide-descendants'} style={[styles.circle, {backgroundColor: fill}, selected && styles.top, shape]}>
      <Touch accessibilityRole={open ? 'radio' : 'button'} accessibilityLabel={open ? condition : `Condition, ${condition}`}
        accessibilityState={open ? {checked: selected} : {expanded: false}} aria-checked={open ? selected : undefined}
        onPress={onPress} style={styles.fill}>
        <Animated.View style={[styles.layer, styles.ring, {borderColor: ink, borderRadius: circle / 2}, ring]} />
        <Animated.View style={[styles.layer, letters]}><Text maxFontSizeMultiplier={1.2} style={[styles.letters, {color: ink}]}>{short}</Text></Animated.View>
        <Animated.View style={[styles.layer, name]}><Text numberOfLines={1} style={[styles.name, {color: ink}]}>{condition}</Text></Animated.View>
      </Touch>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {height},
  circle: {position: 'absolute', overflow: 'hidden'},
  top: {zIndex: 1},
  fill: {flex: 1},
  layer: {...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center'},
  ring: {borderWidth: 2},
  letters: {...ds.font.row},
  name: {...ds.font.button},
});

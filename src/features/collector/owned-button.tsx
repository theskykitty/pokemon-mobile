import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { Extrapolation, interpolate, interpolateColor, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';

import { easeMorph, easeOut, settle, Touch } from '@/components/collector-motion';
import { Icon } from '@/components/collector-ui';
import { RollingNumber } from '@/components/motion-text';
import { colors, ds, type } from '@/design';

export const collectionActionHeight = 64;
const plusWidth = 64;

/** Older Android has no fast blur, the glass is denser there so the page under it cannot be read. */
export const dockBlurs = Platform.OS !== 'android' || Platform.Version >= 31;
export const ownedGlass = dockBlurs ? colors.glassEdge : colors.glassDense;
export const ownedRim = colors.glassLine;

/** Add a copy is solid, the page must never show through it. Owned is a tint of glass, its blur lies under it in the dock. */
export function collectionActionFill(progress: number) {
  'worklet';
  return interpolateColor(progress, [0, 1], [colors.ink, ownedGlass]);
}

export function useCollectionActionProgress(isOwned: boolean, scope?: string) {
  const reduced = useReducedMotion();
  const ownership = useSharedValue(isOwned ? 1 : 0);
  const previousScope = useRef(scope);
  useLayoutEffect(() => {
    const target = isOwned ? 1 : 0;
    const opening = previousScope.current !== scope;
    previousScope.current = scope;
    ownership.set(opening ? target : withTiming(target, {duration: reduced ? 110 : 215, easing: easeMorph}));
  }, [isOwned, ownership, reduced, scope]);
  return ownership;
}

/** Adds the first copy. Once owned, it opens the copies and gives its right end to a plus for another one. */
export function OwnedButton({height, ownership, quantity, celebration, disabled, onCopies, onAdd}: {
  height: number;
  ownership: SharedValue<number>;
  quantity: number;
  celebration: number;
  disabled: boolean;
  onCopies: () => void;
  onAdd: () => void;
}) {
  const scale = useSharedValue(1);
  const checkScale = useSharedValue(1);
  const pulse = useSharedValue(1);
  const reduced = useReducedMotion();
  const [lastOwned, setLastOwned] = useState(quantity || 1);
  if (quantity > 0 && lastOwned !== quantity) setLastOwned(quantity);

  useEffect(() => {
    if (!celebration || reduced) return;
    scale.value = withSequence(withTiming(1.035, {duration: 125, easing: easeOut}), withSpring(1, settle));
    checkScale.value = 0.55;
    checkScale.value = withSpring(1, {damping: 13, stiffness: 275, mass: 0.7});
    pulse.value = 0;
    pulse.value = withTiming(1, {duration: 530, easing: easeOut});
  }, [celebration, checkScale, pulse, reduced, scale]);

  const owned = quantity > 0;
  const button = useAnimatedStyle(() => ({transform: [{scale: scale.value}]}));
  const check = useAnimatedStyle(() => ({transform: [{scale: checkScale.value}]}));
  const halo = useAnimatedStyle(() => ({
    opacity: (1 - pulse.value) * 0.55,
    transform: [{scale: 0.35 + pulse.value * 2.45}],
  }));

  const addStyle = useAnimatedStyle(() => ({
    opacity: interpolate(ownership.get(), [0.12, 0.53], [1, 0], Extrapolation.CLAMP),
    transform: [{translateY: reduced ? 0 : -5 * ownership.get()}],
  }));
  const rim = useAnimatedStyle(() => ({borderColor: interpolateColor(ownership.get(), [0, 1], [colors.inkClear, ownedRim])}));
  const ownedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(ownership.get(), [0.46, 0.9], [0, 1], Extrapolation.CLAMP),
    transform: [{translateY: reduced ? 0 : 5 * (1 - ownership.get())}],
  }));

  return (
    <View style={[styles.control, {height, borderRadius: height / 2}, disabled && styles.disabled]}>
      <Animated.View pointerEvents="none" style={[styles.layer, styles.rim, {borderRadius: height / 2}, rim]} />
      <Animated.View pointerEvents={owned ? 'none' : 'auto'} accessibilityElementsHidden={owned}
        importantForAccessibility={owned ? 'no-hide-descendants' : 'auto'} style={[styles.layer, addStyle]}>
        <Touch accessibilityRole="button" accessibilityLabel="Add a copy" accessibilityState={{disabled}} disabled={disabled}
          onPress={onAdd} style={[styles.fill, styles.content]}>
          <Icon name="plus" size={ds.icon.md} color={colors.background} />
          <Text style={[type.control, styles.addLabel]}>Add a copy</Text>
        </Touch>
      </Animated.View>
      <Animated.View pointerEvents={owned ? 'auto' : 'none'} accessibilityElementsHidden={!owned}
        importantForAccessibility={owned ? 'auto' : 'no-hide-descendants'} style={[styles.layer, styles.split, ownedStyle]}>
        <Touch accessibilityRole="button" accessibilityLabel={`Owned, ${lastOwned} ${lastOwned === 1 ? 'copy' : 'copies'}. Show your copies`}
          accessibilityState={{disabled}} disabled={disabled} onPress={onCopies} style={styles.fill}>
          <Animated.View style={[styles.fill, styles.content, button]}>
            <View style={styles.checkWell}>
              <Animated.View pointerEvents="none" style={[styles.halo, halo]} />
              <Animated.View style={check}><Icon name="check" size={ds.icon.lg} color={colors.positive} /></Animated.View>
            </View>
            <View style={styles.ownedCount}>
              <Text style={styles.label}>Owned</Text>
              <RollingNumber value={lastOwned} style={styles.label} />
            </View>
          </Animated.View>
        </Touch>
        <View style={styles.divider} />
        <Touch accessibilityRole="button" accessibilityLabel="Add another copy" accessibilityState={{disabled}} disabled={disabled}
          onPress={onAdd} style={styles.plus}>
          <Icon name="plus" size={ds.icon.xl} />
        </Touch>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  control: {overflow: 'hidden'},
  layer: {...StyleSheet.absoluteFill},
  rim: {borderWidth: 1},
  fill: {flex: 1},
  split: {flexDirection: 'row', alignItems: 'stretch'},
  divider: {width: 1, marginVertical: ds.space.xl, backgroundColor: colors.glassRim},
  plus: {width: plusWidth, alignItems: 'center', justifyContent: 'center'},
  content: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: ds.space.xs},
  ownedCount: {flexDirection: 'row', alignItems: 'baseline', gap: ds.space.xxs},
  disabled: {opacity: 0.5},
  addLabel: {color: colors.background, flexShrink: 1},
  checkWell: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: 27, height: 27, borderRadius: ds.radius.full, borderWidth: 1.5, borderColor: colors.positiveGlow },
  label: { ...ds.font.control, color: colors.ink },
});

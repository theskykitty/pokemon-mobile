import { BlurView } from 'expo-blur';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, type ComponentRef, type RefObject } from 'react';
import { AccessibilityInfo, Alert, BackHandler, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { colors, ds, shadows, type } from '@/design';
import { easeOut, Touch } from '@/components/collector-motion';
import type { Card } from '@/features/collection/data';

import { dockBlurs, ownedGlass, ownedRim } from './owned-button';

const actions = [
  {key: 'share', label: 'Share', icon: require('@/assets/feather/share.svg')},
  {key: 'set', label: 'View set', icon: require('@/assets/feather/layers.svg')},
  {key: 'copy', label: 'Copy name', icon: require('@/assets/feather/clipboard.svg')},
] as const;

async function run(action: typeof actions[number]['key'], card: Card) {
  if (action === 'set') router.push({pathname: '/expansion/[id]', params: {id: card.setId}});
  else if (action === 'share') {
    try {
      await Share.share({message: `${card.name} · ${card.set} · ${card.number}`});
    } catch {
      Alert.alert('Sharing unavailable', 'The card could not be shared.');
    }
  } else {
    try {
      await Clipboard.setStringAsync(card.name);
      AccessibilityInfo.announceForAccessibility('Name copied');
    } catch {
      Alert.alert('Copying unavailable', 'The name could not be copied.');
    }
  }
}

/** Opens from the three dots, out of its top right corner. The same glass as the buttons below. A tap anywhere else closes it. */
export function CardMenu({card, blurTarget, top, right, onClosed}: {
  card: Card; blurTarget: RefObject<ComponentRef<typeof View> | null>; top: number; right: number; onClosed: () => void;
}) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);
  const closing = useRef(false);

  useLayoutEffect(() => {
    progress.set(withTiming(1, {duration: ds.motion.state, easing: easeOut}));
  }, [progress]);

  const finish = useCallback((action?: typeof actions[number]['key']) => {
    onClosed();
    if (action) void run(action, card);
  }, [card, onClosed]);

  const close = useCallback((action?: typeof actions[number]['key']) => {
    if (closing.current) return;
    closing.current = true;
    progress.set(withTiming(0, {duration: 110, easing: easeOut}, () => { scheduleOnRN(finish, action); }));
  }, [finish, progress]);

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => back.remove();
  }, [close]);

  const motion = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{scale: reduced ? 1 : 0.92 + 0.08 * progress.get()}],
  }));

  return (
    <View accessibilityViewIsModal onAccessibilityEscape={() => close()} style={[StyleSheet.absoluteFill, styles.layer]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={() => close()} style={StyleSheet.absoluteFill} />
      <Animated.View accessibilityRole="menu" style={[styles.menu, {top, right}, motion]}>
        <View pointerEvents="none" style={styles.glass}>
          {dockBlurs && <BlurView blurTarget={blurTarget} blurMethod="dimezisBlurViewSdk31Plus" intensity={40} blurReductionFactor={2.6}
            tint="light" style={StyleSheet.absoluteFill} />}
          <View style={[StyleSheet.absoluteFill, styles.tint]} />
        </View>
        {actions.map(({key, label, icon}) => (
          <Touch key={key} accessibilityRole="menuitem" onPress={() => close(key)} style={styles.item}>
            <Image source={icon} contentFit="contain" tintColor={colors.ink} style={styles.icon} />
            <Text style={type.body}>{label}</Text>
          </Touch>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {zIndex: 60},
  menu: {
    position: 'absolute', minWidth: 184, paddingVertical: ds.space.xs, borderRadius: ds.radius.group,
    boxShadow: shadows.floating, transformOrigin: 'top right',
  },
  glass: {...StyleSheet.absoluteFill, borderRadius: ds.radius.group, overflow: 'hidden'},
  tint: {borderRadius: ds.radius.group, borderWidth: 1, borderColor: ownedRim, backgroundColor: ownedGlass},
  item: {minHeight: ds.size.button, flexDirection: 'row', alignItems: 'center', gap: ds.space.lg, paddingLeft: ds.space.lg, paddingRight: ds.space.xl},
  icon: {width: 22, height: 22},
});

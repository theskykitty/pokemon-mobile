import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type PressableProps } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { colors, ds } from '@/design';

/** Pages, cards and search open and close at once for now. Set to true to bring their motion back. */
export const pageTransitions: boolean = false;

export const easeOut = Easing.bezier(0.23, 1, 0.32, 1);
export const easeMorph = Easing.bezier(0.77, 0, 0.175, 1);
export const drawerEase = Easing.bezier(0.32, 0.72, 0, 1);
/** The same curve played backwards. */
const drawerEaseBack = Easing.bezier(1, 0, 0.68, 0.28);
export const settle = { damping: 21, stiffness: 310, mass: 0.72 };
export const pressDepth = 0.014;
export const pressFade = 0.035;
export const pressInMotion = {duration: ds.motion.pressIn, easing: easeOut};
export const reducedReleaseMotion = {duration: ds.motion.pressOut, easing: easeOut};
export const tabMotion = {duration: ds.motion.change, easing: easeMorph};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function Touch({ style, onPressIn, onPressOut, onHoverIn, onHoverOut, ...props }: PressableProps) {
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const press = useSharedValue(0);
  const feedback = useAnimatedStyle(() => ({
    transform: [{scale: reduced ? 1 : 1 - press.value * pressDepth}],
    opacity: 1 - press.value * pressFade,
  }));

  return (
    <AnimatedPressable
      {...props}
      onPressIn={(event) => {
        press.value = withTiming(1, pressInMotion);
        if (typeof style === 'function') setPressed(true);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        press.value = withTiming(0, reducedReleaseMotion);
        if (typeof style === 'function') setPressed(false);
        onPressOut?.(event);
      }}
      onHoverIn={(event) => { if (typeof style === 'function') setHovered(true); onHoverIn?.(event); }}
      onHoverOut={(event) => { if (typeof style === 'function') setHovered(false); onHoverOut?.(event); }}
      style={[typeof style === 'function' ? style({pressed, hovered}) : style, feedback]}
    />
  );
}

/** With `mirrored` the panel leaves exactly as it came. One let go by a finger is already moving, so it leaves at once. */
export function usePanelEntrance(visible: boolean, afterExit?: () => void, mirrored = false) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);
  const drag = useSharedValue(0);

  useEffect(() => {
    if (visible) drag.value = 0;
    const back = mirrored && !visible && drag.value === 0;
    progress.value = withTiming(visible ? 1 : 0, {
      duration: reduced ? 125 : visible || back ? 300 : 220,
      easing: back ? drawerEaseBack : drawerEase,
    }, (finished) => {
      if (finished && !visible && afterExit) scheduleOnRN(afterExit);
    });
  }, [afterExit, drag, mirrored, progress, reduced, visible]);

  const shadeStyle = useAnimatedStyle(() => ({
    opacity: progress.value * Math.max(0.28, 1 - drag.value / 490),
  }));

  return { progress, drag, shadeStyle, reduced };
}

export function DrawerHandle({
  drag, onClose, enabled = true, children,
}: {
  drag: SharedValue<number>;
  onClose: () => void;
  enabled?: boolean;
  children?: ReactNode;
}) {
  const reduced = useReducedMotion();
  const released = useSharedValue(false);
  const pan = Gesture.Pan()
    .enabled(enabled && !reduced)
    .activeOffsetY(6)
    .failOffsetX([-18, 18])
    .onBegin(() => { released.value = false; })
    .onUpdate(({ translationY }) => { drag.set(Math.max(0, translationY)); })
    .onEnd(({ translationY, velocityY }) => {
      if (translationY > 66 || (translationY > 18 && velocityY > 650)) {
        released.value = true;
        scheduleOnRN(onClose);
      }
    })
    .onFinalize(() => {
      if (!released.value) drag.set(withSpring(0, settle));
    });

  return (
    <GestureDetector gesture={pan}>
      <View collapsable={false} style={styles.handleTarget}>
        {children ?? (
          <Touch accessibilityRole="button" accessibilityLabel="Close panel" disabled={!enabled}
            onPress={onClose} style={styles.handleButton}>
            <View style={styles.handle} />
          </Touch>
        )}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  handleTarget: { height: 34, width: '100%', alignItems: 'center', justifyContent: 'center' },
  handleButton: { width: '100%', alignSelf: 'stretch', height: '100%', alignItems: 'center', justifyContent: 'center' },
  handle: { width: 35, height: 4, borderRadius: ds.radius.key, backgroundColor: colors.handle },
});

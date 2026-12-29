import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Platform, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { easeOut, pressDepth, pressFade, pressInMotion, reducedReleaseMotion, Touch } from '@/components/collector-motion';

export const holdMs = 380;
const holdDelay = 130;
const holdDepth = 0.035;

/** A small tick the moment the hold counts. The phone may have vibration turned off, then nothing happens. */
export function holdTick() {
  if (Platform.OS === 'web') return;
  const feedback = Platform.OS === 'android' ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Long_Press)
    : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  feedback.catch(() => {});
}

type CardHoldProps = {
  label: string;
  holdLabel: string;
  onPress: () => void;
  onHold: () => void;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** CardTap that also answers to holding. The card sinks a little further while held, so the second action announces itself. */
export function CardHold(props: CardHoldProps) {
  if (Platform.OS === 'web') {
    return <Touch accessibilityRole="button" accessibilityLabel={props.label} style={props.style}
      onPress={props.onPress} onLongPress={props.onHold} delayLongPress={holdMs}>{props.children}</Touch>;
  }
  return <NativeCardHold {...props} />;
}

function NativeCardHold({label, holdLabel, onPress, onHold, style, children}: CardHoldProps) {
  const reduced = useReducedMotion();
  const pressed = useSharedValue(0);
  const held = useSharedValue(0);
  const feedback = useAnimatedStyle(() => ({
    opacity: 1 - pressed.get() * pressFade,
    transform: [{scale: reduced ? 1 : 1 - pressed.get() * pressDepth - held.get() * holdDepth}],
  }));
  function finishHold() {
    holdTick();
    onHold();
  }

  const hold = Gesture.LongPress().minDuration(holdMs).maxDistance(10)
    .onBegin(() => { held.set(withDelay(holdDelay, withTiming(1, {duration: holdMs - holdDelay, easing: easeOut}))); })
    .onStart(() => { scheduleOnRN(finishHold); })
    .onFinalize(() => { held.set(withTiming(0, reducedReleaseMotion)); });
  const tap = Gesture.Tap().maxDistance(18).maxDuration(650)
    .onBegin(() => { pressed.set(withTiming(1, pressInMotion)); })
    .onEnd((_event, success) => { if (success) scheduleOnRN(onPress); })
    .onFinalize(() => { pressed.set(withTiming(0, reducedReleaseMotion)); });

  return (
    <GestureDetector gesture={Gesture.Exclusive(hold, tap)}>
      <Animated.View collapsable={false} accessible accessibilityRole="button" accessibilityLabel={label}
        onAccessibilityTap={() => onPress()} accessibilityActions={[{name: 'activate'}, {name: 'hold', label: holdLabel}]}
        onAccessibilityAction={({nativeEvent}) => {
          if (nativeEvent.actionName === 'activate') onPress();
          if (nativeEvent.actionName === 'hold') onHold();
        }}
        style={[style, feedback]}>
        {children}
      </Animated.View>
    </GestureDetector>
  );
}

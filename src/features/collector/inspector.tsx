import * as Brightness from 'expo-brightness';
import { useIsFocused, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef } from 'react';
import { AppState, BackHandler, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing, SensorType, useAnimatedReaction, useAnimatedSensor, useAnimatedStyle, useReducedMotion,
  useSharedValue, withDelay, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { settle } from '@/components/collector-motion';
import { IconButton } from '@/components/collector-ui';
import { colors, ds, shadows } from '@/design';
import { getCard, type Card } from '@/features/collection/data';

import { CardArtwork, cardAspect } from './cards';
import { goBack } from './navigation';
import { useWishlist } from './wishlist';

const tiltLimit = 0.23;
const zoomLimit = 2.8;
const zoomSpring = { ...settle, overshootClamping: true };
const expandEase = Easing.bezier(0.22, 1, 0.36, 1);

export type ArtworkOrigin = {
  x: number;
  y: number;
  width: number;
  height: number;
  viewportWidth: number;
  viewportHeight: number;
};

type Quaternion = {qx: number; qy: number; qz: number; qw: number};

let brightnessUpdates = Promise.resolve();

function usePreviewBrightness(focused: boolean) {
  useEffect(() => {
    if (!focused || (Platform.OS !== 'android' && Platform.OS !== 'ios')) return;
    let restore: (() => Promise<void>) | undefined;

    function update(active: boolean) {
      brightnessUpdates = brightnessUpdates.then(async () => {
        if (active && !restore) {
          const usesSystem = Platform.OS === 'android' && await Brightness.isUsingSystemBrightnessAsync();
          const previous = usesSystem ? 0 : await Brightness.getBrightnessAsync();
          await Brightness.setBrightnessAsync(1);
          restore = usesSystem ? Brightness.restoreSystemBrightnessAsync : () => Brightness.setBrightnessAsync(previous);
        } else if (!active && restore) {
          await restore();
          restore = undefined;
        }
      }).catch(() => undefined);
    }

    update(AppState.currentState === 'active');
    const subscription = AppState.addEventListener('change', (state) => update(state === 'active'));
    return () => {
      subscription.remove();
      update(false);
    };
  }, [focused]);
}

function clamp(value: number, min: number, max: number) {
  'worklet';
  return Math.max(min, Math.min(max, value));
}

function visibleOffset(value: number, scale: number, image: number, viewport: number) {
  'worklet';
  const limit = Math.max(0, (image * scale - viewport) / 2);
  return clamp(value, -limit, limit);
}

function MotionSensor({ x, y, progress }: {
  x: SharedValue<number>;
  y: SharedValue<number>;
  progress: SharedValue<number>;
}) {
  const { sensor } = useAnimatedSensor(SensorType.ROTATION, {interval: 16, adjustToInterfaceOrientation: true});
  const reference = useSharedValue<Quaternion | null>(null);

  useAnimatedReaction(() => sensor.value, (sample, previous) => {
    if (progress.value < 0.97 || !previous || Math.abs(sample.qx) + Math.abs(sample.qy) + Math.abs(sample.qz) + Math.abs(sample.qw) < 0.9) return;
    if (reference.value === null) {
      reference.value = sample;
      x.set(0);
      y.set(0);
      return;
    }

    const a = reference.value;
    const b = sample;
    const qw = a.qw * b.qw + a.qx * b.qx + a.qy * b.qy + a.qz * b.qz;
    const qx = a.qw * b.qx - a.qx * b.qw - a.qy * b.qz + a.qz * b.qy;
    const qy = a.qw * b.qy + a.qx * b.qz - a.qy * b.qw - a.qz * b.qx;
    const qz = a.qw * b.qz - a.qx * b.qy + a.qy * b.qx - a.qz * b.qw;
    const pitch = Math.atan2(2 * (qw * qx + qy * qz), 1 - 2 * (qx * qx + qy * qy));
    const roll = Math.asin(clamp(2 * (qw * qy - qz * qx), -1, 1));
    const angle = Math.hypot(pitch, roll);
    const amount = tiltLimit * Math.tanh(Math.max(0, angle - 0.009) / 0.26);
    const gain = amount / Math.max(angle, 0.001);
    const dx = -pitch * gain - x.value;
    const dy = roll * gain - y.value;
    const response = 0.17 + 0.25 * clamp(Math.hypot(dx, dy) / 0.085, 0, 1);
    x.set(x.get() + dx * response);
    y.set(y.get() + dy * response);
  });

  return null;
}

export function CardInspectorScreen() {
  const { id } = useLocalSearchParams<{id: string}>();
  const card = getCard(id);
  const progress = useSharedValue(0);
  if (!card) {
    return <View style={styles.missing}><IconButton name="close" label="Back" onPress={goBack} /></View>;
  }
  return <CardInspector card={card} progress={progress} onClosed={goBack} />;
}

export function CardInspector({ card, origin, progress, onClosed }: {
  card: Card;
  origin?: ArtworkOrigin;
  progress: SharedValue<number>;
  onClosed: () => void;
}) {
  const window = useWindowDimensions();
  const width = origin?.viewportWidth ?? window.width;
  const height = origin?.viewportHeight ?? window.height;
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  usePreviewBrightness(focused);
  const reduced = useReducedMotion();
  const { ids, toggle } = useWishlist();
  const entered = useRef(false);
  const exiting = useRef(false);
  const sensorX = useSharedValue(0);
  const sensorY = useSharedValue(0);
  const touchX = useSharedValue(0);
  const touchY = useSharedValue(0);
  const zoom = useSharedValue(1);
  const offsetX = useSharedValue(0);
  const offsetY = useSharedValue(0);
  const panStartX = useSharedValue(0);
  const panStartY = useSharedValue(0);
  const pinchStart = useSharedValue(1);
  const pinchAnchorX = useSharedValue(0);
  const pinchAnchorY = useSharedValue(0);
  const sweep = useSharedValue(1);

  const top = Math.max(insets.top + 8, 24);
  const bottom = Math.max(insets.bottom + 12, height * 0.12, 24);
  const stage = Math.max(120, height - top - bottom - 108);
  const centerY = top + 44 + stage / 2;
  const imageWidth = Math.min(width - 44, Math.max(100, (stage - 32) * cardAspect), 410);
  const imageHeight = imageWidth / cardAspect;
  const sourceDx = origin ? origin.x + origin.width / 2 - width / 2 : 0;
  const sourceDy = origin ? origin.y + origin.height / 2 - centerY : 10;
  const sourceScale = origin ? origin.width / imageWidth : 0.94;
  const liked = ids.includes(card.id);
  const number = card.number.split('/').map((part) => part.padStart(3, '0')).join('/');

  const enter = useCallback(() => {
    if (entered.current || exiting.current) return;
    entered.current = true;
    progress.set(withTiming(1, {duration: reduced ? 130 : 365, easing: expandEase}));
    if (!reduced) {
      sweep.set(0);
      sweep.set(withDelay(170, withTiming(1, {duration: 500, easing: Easing.inOut(Easing.quad)})));
    }
  }, [progress, reduced, sweep]);

  useEffect(() => {
    const fallback = setTimeout(enter, 90);
    return () => clearTimeout(fallback);
  }, [enter]);

  const close = useCallback(() => {
    if (exiting.current) return;
    exiting.current = true;
    sweep.set(1);
    progress.set(withTiming(0, {duration: reduced ? 110 : 260, easing: expandEase}, (finished) => {
      if (finished) scheduleOnRN(onClosed);
    }));
  }, [onClosed, progress, reduced, sweep]);

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => back.remove();
  }, [close]);

  function toggleZoom() {
    'worklet';
    zoom.value = reduced ? (zoom.value > 1.06 ? 1 : 2) : withSpring(zoom.value > 1.06 ? 1 : 2, zoomSpring);
    offsetX.value = reduced ? 0 : withSpring(0, zoomSpring);
    offsetY.value = reduced ? 0 : withSpring(0, zoomSpring);
  }

  const pinch = Gesture.Pinch()
    .onStart(({focalX, focalY}) => {
      pinchStart.value = zoom.value;
      pinchAnchorX.value = (focalX - width / 2 - offsetX.value) / zoom.value;
      pinchAnchorY.value = (focalY - centerY - offsetY.value) / zoom.value;
    })
    .onUpdate(({scale, focalX, focalY}) => {
      const next = clamp(pinchStart.value * scale, 1, zoomLimit);
      zoom.value = next;
      offsetX.value = visibleOffset(focalX - width / 2 - pinchAnchorX.value * next, next, imageWidth, width);
      offsetY.value = visibleOffset(focalY - centerY - pinchAnchorY.value * next, next, imageHeight, stage);
    })
    .onFinalize(() => {
      if (zoom.value < 1.03) {
        zoom.value = 1;
        offsetX.value = 0;
        offsetY.value = 0;
      }
    });

  const pan = Gesture.Pan().minDistance(4).maxPointers(1)
    .onStart(() => {
      panStartX.value = offsetX.value;
      panStartY.value = offsetY.value;
    })
    .onUpdate(({translationX, translationY}) => {
      if (zoom.value > 1.03) {
        offsetX.value = visibleOffset(panStartX.value + translationX, zoom.value, imageWidth, width);
        offsetY.value = visibleOffset(panStartY.value + translationY, zoom.value, imageHeight, stage);
      } else if (!reduced) {
        touchY.value = clamp(translationX / 480, -tiltLimit, tiltLimit);
        touchX.value = clamp(-translationY / 480, -tiltLimit, tiltLimit);
      }
    })
    .onFinalize(() => {
      touchX.value = withSpring(0, settle);
      touchY.value = withSpring(0, settle);
    });

  const tap = Gesture.Tap().numberOfTaps(2).onEnd((_event, success) => { if (success) toggleZoom(); });
  const gesture = Gesture.Simultaneous(pinch, pan, tap);

  const backdrop = useAnimatedStyle(() => ({opacity: progress.value}));
  const previewShadow = useAnimatedStyle(() => ({opacity: clamp((progress.value - 0.15) / 0.85, 0, 1)}));
  const controls = useAnimatedStyle(() => ({opacity: clamp(progress.value * 1.65 - 0.65, 0, 1)}));
  const artwork = useAnimatedStyle(() => {
    const p = progress.value;
    const interaction = clamp((p - 0.45) / 0.55, 0, 1);
    const scale = reduced ? 1 : sourceScale + (1 - sourceScale) * p;
    return {
      opacity: origin && !reduced ? 1 : p,
      transform: [
        {translateX: (reduced ? 0 : sourceDx * (1 - p)) + offsetX.value * interaction},
        {translateY: (reduced ? 0 : sourceDy * (1 - p)) + offsetY.value * interaction},
        {scale: scale * (1 + (zoom.value - 1) * interaction)},
      ],
    };
  });

  const artworkCorners = useAnimatedStyle(() => {
    if (!origin || reduced) return {borderRadius: ds.radius.artHero};
    const p = progress.value;
    const scale = sourceScale + (1 - sourceScale) * p;
    return {borderRadius: (12 + p) / scale};
  });

  const tilt = useAnimatedStyle(() => {
    const strength = reduced ? 0 : clamp(1 - (zoom.value - 1) * 5, 0, 1) * clamp((progress.value - 0.65) / 0.35, 0, 1);
    const pitch = clamp(sensorX.value + touchX.value, -tiltLimit, tiltLimit) * strength;
    const roll = clamp(sensorY.value + touchY.value, -tiltLimit, tiltLimit) * strength;
    return {
      transform: [{perspective: 960}, {rotateX: `${pitch}rad`}, {rotateY: `${roll}rad`}],
    };
  });

  const reflection = useAnimatedStyle(() => {
    const roll = clamp((sensorY.value + touchY.value) / tiltLimit, -1, 1);
    const pitch = clamp((sensorX.value + touchX.value) / tiltLimit, -1, 1);
    return {
      opacity: reduced || zoom.value > 1.04 ? 0 : Math.min(1, Math.hypot(roll, pitch)) * 0.085 * clamp((progress.value - 0.65) / 0.35, 0, 1),
      transform: [{translateX: roll * imageWidth * 0.32}, {translateY: -pitch * imageHeight * 0.16}],
    };
  });
  const openingGlare = useAnimatedStyle(() => {
    const time = sweep.get();
    return {
      opacity: Math.sin(Math.PI * time) * 0.24,
      transform: [{translateX: (time * 2 - 1) * imageWidth * 0.95}],
    };
  });

  return (
    <View accessibilityViewIsModal style={StyleSheet.absoluteFill}>
      <StatusBar style="light" />
      {focused && !reduced && Platform.OS !== 'web' && <MotionSensor x={sensorX} y={sensorY} progress={progress} />}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.backdrop, backdrop]} />

      <GestureDetector gesture={gesture}>
        <View collapsable={false} style={styles.stage}>
          <Animated.View style={[styles.artwork, {
            left: (width - imageWidth) / 2, top: centerY - imageHeight / 2, width: imageWidth, height: imageHeight,
          }, artwork]}>
            <Animated.View style={[styles.card, tilt]}>
              <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.cardShadow, previewShadow]} />
              <Animated.View style={[styles.clipped, artworkCorners]}>
                <CardArtwork card={card} style={{width: imageWidth, borderRadius: 0}} fullResolution previewThumbnail onDisplay={enter} />
                {!reduced && <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, openingGlare]}>
                  <Svg width="100%" height="100%">
                    <Defs>
                      <LinearGradient id="opening-glare" x1="0%" y1="70%" x2="100%" y2="30%">
                        <Stop offset="0.29" stopColor={colors.white} stopOpacity={0} />
                        <Stop offset="0.51" stopColor={colors.white} stopOpacity={0.85} />
                        <Stop offset="0.72" stopColor={colors.white} stopOpacity={0} />
                      </LinearGradient>
                    </Defs>
                    <Rect width="100%" height="100%" fill="url(#opening-glare)" />
                  </Svg>
                </Animated.View>}
                {card.variants[0] === 'Holofoil' && (
                  <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, reflection]}>
                    <Svg width="100%" height="100%">
                      <Defs>
                        <LinearGradient id="card-reflection" x1="0%" y1="100%" x2="95%" y2="0%">
                          <Stop offset="0.22" stopColor={colors.white} stopOpacity={0} />
                          <Stop offset="0.51" stopColor={colors.white} stopOpacity={0.91} />
                          <Stop offset="0.78" stopColor={colors.white} stopOpacity={0} />
                        </LinearGradient>
                      </Defs>
                      <Rect width="100%" height="100%" fill="url(#card-reflection)" />
                    </Svg>
                  </Animated.View>
                )}
              </Animated.View>
            </Animated.View>
          </Animated.View>
        </View>
      </GestureDetector>

      <Animated.View style={[styles.toolbar, {top}, controls]}>
        <IconButton name="close" label="Close inspector" onPress={close} style={styles.control} iconColor={colors.onDark} />
        <Text accessibilityRole="header" style={styles.title} numberOfLines={1}>{card.name}</Text>
        <IconButton name={liked ? 'heart-filled' : 'heart'} label={liked ? 'Remove from wishlist' : 'Add to wishlist'}
          onPress={() => toggle(card.id)} style={styles.control} iconColor={colors.onDark} />
      </Animated.View>
      <Animated.View style={[styles.caption, {bottom}, controls]}>
        <Text style={styles.print}>{number} · {card.rarity}</Text>
        <Text style={styles.meta}>{card.set} · English · {card.variants[0]}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: colors.backdrop },
  missing: { flex: 1, padding: ds.space.xxxl, paddingTop: 54 },
  toolbar: { position: 'absolute', left: 20, right: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: ds.space.md },
  control: { backgroundColor: colors.backdropControl, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.backdropLine },
  title: { ...ds.font.control, flex: 1, textAlign: 'center', color: colors.onDark },
  stage: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' },
  artwork: { position: 'absolute' },
  card: { flex: 1 },
  cardShadow: { borderRadius: ds.radius.artHero, boxShadow: shadows.inspector },
  clipped: { flex: 1, borderRadius: ds.radius.artHero, overflow: 'hidden' },
  caption: { position: 'absolute', left: 23, right: 23, alignItems: 'center', gap: ds.space.xxs, minHeight: ds.size.row },
  print: { ...ds.font.secondary, color: colors.onDark, textAlign: 'center' },
  meta: { ...ds.font.secondary, color: colors.backdropMuted, textAlign: 'center' },
});

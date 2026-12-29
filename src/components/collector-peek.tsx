import { BlurTargetView, BlurView } from 'expo-blur';
import { useFocusEffect, useRoute } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { BackHandler, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { colors, ds } from '@/design';

import { easeOut, pageTransitions } from './collector-motion';
import { useOverlayAbove, useOverSearch, usePageBelow } from './page-stack';

type BlurTarget = RefObject<ComponentRef<typeof View> | null>;
const PeekSourceContext = createContext<{
  targets: Readonly<Record<string, BlurTarget>>;
  register: (page: string, target: BlurTarget) => () => void;
  leaving?: string;
  setLeaving: (page: string) => void;
}>({targets: {}, register: () => () => {}, setLeaving: () => {}});
/** A covered page keeps its blur until the one above has settled. */
const blurReleaseMs = 450;
const AnimatedBlur = Animated.createAnimatedComponent(BlurView);
const blurIntensity = 42;
const backdropEnter = {duration: 420, easing: Easing.inOut(Easing.quad)};
const backdropLeave = {duration: 220, easing: Easing.inOut(Easing.quad)};
const cardScaleIn = Easing.bezier(0.24, 0.62, 0.32, 1);
const cardScaleOut = Easing.bezier(0.38, 0.08, 0.36, 1);

export function PeekBackdropProvider({ children }: { children: ReactNode }) {
  const [targets, setTargets] = useState<Readonly<Record<string, BlurTarget>>>({});
  const [leaving, setLeaving] = useState<string>();
  const register = useCallback((page: string, target: BlurTarget) => {
    setTargets((current) => ({...current, [page]: target}));
    return () => setTargets((current) => {
      if (current[page] !== target) return current;
      const {[page]: _gone, ...rest} = current;
      return rest;
    });
  }, []);
  return <PeekSourceContext.Provider value={{targets, register, leaving, setLeaving}}>{children}</PeekSourceContext.Provider>;
}

/** What to blur behind this page, and whether to: only the topmost card does, so blurs never pile up. */
export function usePeekBackdrop() {
  const {targets, leaving} = useContext(PeekSourceContext);
  const {name} = useRoute();
  const below = usePageBelow();
  const above = useOverlayAbove();
  // Cards opened over the search only darken it, so its blur has to stay.
  const covered = name !== 'search' && above !== undefined && above !== leaving;
  const [released, setReleased] = useState(covered);
  // Back at once when the page above starts to leave.
  if (released && !covered) setReleased(false);
  useEffect(() => {
    if (!covered) return;
    const timer = setTimeout(() => setReleased(true), blurReleaseMs);
    return () => clearTimeout(timer);
  }, [covered]);
  return {target: below ? targets[below] : undefined, blurred: !(released && covered)};
}

/** Tells the page below that this one is on its way out. */
export function useAnnounceLeaving() {
  const {key} = useRoute();
  const {setLeaving} = useContext(PeekSourceContext);
  return useCallback(() => setLeaving(key), [key, setLeaving]);
}

export function PeekBackdropSource({ children }: { children: ReactNode }) {
  const target = useRef<ComponentRef<typeof View>>(null);
  const {key} = useRoute();
  const {register} = useContext(PeekSourceContext);
  useLayoutEffect(() => register(key, target), [key, register]);
  return <BlurTargetView ref={target} style={styles.source}>{children}</BlurTargetView>;
}

/** Blur and shade behind an open page. The blur itself grows and clears, it never just appears. `dim` darkens it for white text. */
export function PeekBackdrop({progress, dim = false}: {progress: SharedValue<number>; dim?: boolean}) {
  const {target, blurred} = usePeekBackdrop();
  const overSearch = useOverSearch();
  const shade = useAnimatedStyle(() => ({opacity: progress.get()}));
  // Zero intensity breaks the native blur, so its faintest step is faded instead.
  const edge = useAnimatedStyle(() => ({opacity: Math.min(1, progress.get() * 8)}));
  const blur = useAnimatedProps(() => ({intensity: Math.max(1, blurIntensity * progress.get())}));
  // The search stays where it is, blurring the page below it again would flash.
  if (overSearch) return <Animated.View pointerEvents="none"
    style={[StyleSheet.absoluteFill, overSearch === 'direct' ? styles.overSearch : styles.overSearchCard, shade]} />;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {blurred && <Animated.View style={[StyleSheet.absoluteFill, edge]}>
        <AnimatedBlur blurTarget={target} blurMethod={target ? 'dimezisBlurViewSdk31Plus' : 'none'}
          animatedProps={blur} blurReductionFactor={2.6} tint="light" style={StyleSheet.absoluteFill} />
      </Animated.View>}
      <Animated.View style={[StyleSheet.absoluteFill, styles.shade, shade]} />
      {dim && <Animated.View style={[StyleSheet.absoluteFill, styles.dim, shade]} />}
    </View>
  );
}

export function CardPeek({ children, onClose, canClose, covered = false, inspecting = false, fullWidth = false,
  inheritsBackdrop = false, closeLabel = 'Close card details', dismissOnBackdrop = true, dim, bottomActions }: {
  children: (close: () => void, arrival: SharedValue<number>) => ReactNode;
  onClose: () => void;
  canClose?: () => boolean;
  covered?: boolean;
  inspecting?: boolean;
  fullWidth?: boolean;
  inheritsBackdrop?: boolean;
  closeLabel?: string;
  dismissOnBackdrop?: boolean;
  dim?: boolean;
  bottomActions?: (interactive: boolean) => ReactNode;
}) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(pageTransitions ? 0 : 1);
  const arrival = useSharedValue(pageTransitions ? 0 : 1);
  const muted = useSharedValue(covered ? 1 : 0);
  const closing = useSharedValue(false);
  // Only for a page that brings its own backdrop: the content fades, the blur takes its time.
  const backdrop = useSharedValue(0);
  const presence = useSharedValue(inheritsBackdrop ? 1 : 0);
  const [leaving, setLeaving] = useState(false);
  const announceLeaving = useAnnounceLeaving();
  const [actionsReady, setActionsReady] = useState(!pageTransitions);
  const hasActions = Boolean(bottomActions);

  useLayoutEffect(() => {
    if (inheritsBackdrop) return;
    backdrop.set(withTiming(1, backdropEnter));
    presence.set(withTiming(1, {duration: 220, easing: easeOut}));
  }, [backdrop, inheritsBackdrop, presence]);

  useLayoutEffect(() => {
    if (!pageTransitions) return;
    progress.set(withTiming(1, {duration: reduced ? 100 : hasActions ? 285 : 205, easing: easeOut}));
    arrival.set(withTiming(1, {duration: reduced ? 130 : hasActions ? 330 : 255, easing: hasActions ? cardScaleIn : Easing.linear}, (finished) => {
      if (finished) scheduleOnRN(setActionsReady, true);
    }));
  }, [arrival, hasActions, progress, reduced]);

  useEffect(() => {
    muted.value = withTiming(covered ? 1 : 0, {duration: ds.motion.state, easing: easeOut});
  }, [covered, muted]);

  const close = useCallback(() => {
    if (closing.get() || canClose?.() === false) return;
    closing.set(true);
    if (hasActions) setActionsReady(false);
    if (!pageTransitions && inheritsBackdrop) {
      onClose();
      return;
    }
    function finish(finished?: boolean) {
      'worklet';
      if (finished) scheduleOnRN(onClose);
    }
    if (!inheritsBackdrop) {
      // Nothing can be tapped on the way out, or closing would take the newly opened page with it.
      setLeaving(true);
      announceLeaving();
      presence.set(withTiming(0, {duration: ds.motion.state, easing: easeOut}));
      backdrop.set(withTiming(0, backdropLeave, finish));
      return;
    }
    const duration = hasActions && !reduced ? 370 : 115;
    progress.set(withTiming(0, {duration, easing: hasActions ? cardScaleOut : easeOut}, finish));
    if (hasActions) arrival.set(withTiming(0, {duration, easing: cardScaleOut}));
  }, [announceLeaving, arrival, backdrop, canClose, closing, hasActions, inheritsBackdrop, onClose, presence, progress, reduced]);

  useFocusEffect(useCallback(() => {
    if (covered || inspecting) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => subscription.remove();
  }, [close, covered, inspecting]));

  const panel = useAnimatedStyle(() => ({
    opacity: presence.value * progress.value * (1 - 0.64 * muted.value),
    transform: [{scale: reduced || hasActions ? 1 : 0.967 + progress.value * 0.033}],
  }));
  return (
    <View pointerEvents="box-none" style={[styles.root, fullWidth && styles.edgeRoot]}>
      {!inheritsBackdrop && <PeekBackdrop progress={backdrop} dim={dim} />}
      {dismissOnBackdrop ? <Pressable accessibilityRole="button" accessibilityLabel={closeLabel}
        onPress={close} disabled={covered || inspecting} style={StyleSheet.absoluteFill} /> : (
        <View collapsable={false} importantForAccessibility="no" onStartShouldSetResponder={() => true} style={StyleSheet.absoluteFill} />
      )}
      <Animated.View accessibilityViewIsModal={!hasActions} pointerEvents={covered || inspecting || leaving ? 'none' : 'auto'}
        style={[styles.content, fullWidth && styles.edgeContent, panel]}>
        {children(close, arrival)}
      </Animated.View>
      {bottomActions?.(actionsReady && !covered && !inspecting)}
    </View>
  );
}

export function PeekRise({ arrival, distance, delay = 0, style, children }: {
  arrival: SharedValue<number>;
  distance: number;
  delay?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const motion = useAnimatedStyle(() => {
    const time = Math.max(0, Math.min(1, (arrival.value - delay) / (1 - delay)));
    const remaining = (1 - time) ** 3;
    const fade = Math.min(1, time * 1.65);
    return {
      opacity: 1 - (1 - fade) ** 2,
      transform: [{translateY: reduced ? 0 : distance * remaining}],
    };
  });
  return <Animated.View style={[style, motion]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  source: { flex: 1 },
  root: { flex: 1, alignItems: 'center', paddingHorizontal: ds.space.md },
  edgeRoot: { paddingHorizontal: 0 },
  shade: { backgroundColor: colors.shadeLight },
  dim: { backgroundColor: colors.shadeMedium },
  overSearch: { backgroundColor: colors.shadeStrong },
  overSearchCard: { backgroundColor: colors.shadeSolid },
  content: { flex: 1, width: '100%', maxWidth: 470 },
  edgeContent: { maxWidth: '100%' },
});

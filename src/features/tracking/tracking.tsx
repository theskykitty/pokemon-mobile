import { useEffect, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { easeOut, Touch } from '@/components/collector-motion';
import { Icon } from '@/components/collector-ui';
import { colors, ds } from '@/design';

import { getEntity, type Entity } from './entities';
import { isComplete, useProgress, type Progress } from './progress';
import { useTracking } from './store';

export type TrackedEntity = {entity: Entity; progress: Progress};

/** The closest to complete first, finished ones at the end. */
export function useTracked() {
  const {ids, loaded} = useTracking();
  const progressOf = useProgress();
  const tracked = useMemo(() => {
    const share = ({count, total}: Progress) => total ? count / total : 0;
    return ids.flatMap((key): TrackedEntity[] => {
      const entity = getEntity(key);
      return entity ? [{entity, progress: progressOf(entity)}] : [];
    }).sort((a, b) => Number(isComplete(a.progress)) - Number(isComplete(b.progress)) || share(b.progress) - share(a.progress));
  }, [ids, progressOf]);
  return {tracked, loaded};
}

export type TrackControl = {name: string; tracked: boolean; press: () => void};

/** State behind a Track button. */
export function useTrackControl({key, name}: Entity): TrackControl {
  const {ids, toggle} = useTracking();
  return {name, tracked: ids.includes(key), press: () => toggle(key)};
}

/** The target turns into a check while something is tracked. */
export function TrackMark({tracked}: {tracked: boolean}) {
  const reduced = useReducedMotion();
  const on = useSharedValue(tracked ? 1 : 0);
  useEffect(() => {
    on.set(reduced ? Number(tracked) : withTiming(Number(tracked), {duration: ds.motion.change, easing: easeOut}));
  }, [on, reduced, tracked]);
  const target = useAnimatedStyle(() => ({opacity: 1 - on.get(), transform: [{scale: 1 - on.get() * 0.4}]}));
  const check = useAnimatedStyle(() => ({opacity: on.get(), transform: [{scale: 0.6 + on.get() * 0.4}]}));
  return <>
    <Animated.View style={target}><Icon name="target" size={ds.icon.xl} /></Animated.View>
    <Animated.View style={[StyleSheet.absoluteFill, styles.center, check]}><Icon name="check" size={ds.icon.xl} /></Animated.View>
  </>;
}

export const trackLabel = ({name, tracked}: TrackControl) => tracked ? `Stop tracking ${name}` : `Track ${name}`;

/** The same as on a set, gray because glass would be lost on a white page. */
export function TrackButton({control}: {control: TrackControl}) {
  return (
    <Touch accessibilityRole="button" accessibilityState={{selected: control.tracked}} accessibilityLabel={trackLabel(control)}
      onPress={control.press} style={styles.button}><TrackMark tracked={control.tracked} /></Touch>
  );
}

const styles = StyleSheet.create({
  button: {width: ds.size.touch, height: ds.size.touch, borderRadius: ds.radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface},
  center: {alignItems: 'center', justifyContent: 'center'},
});

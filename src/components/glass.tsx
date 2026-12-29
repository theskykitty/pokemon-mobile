import { BlurView } from 'expo-blur';
import type { ComponentRef, ReactNode, RefObject } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Touch } from '@/components/collector-motion';
import { colors, ds } from '@/design';
import { glass } from '@/features/collector/detail-glass';
import { dockBlurs } from '@/features/collector/owned-button';

export type GlassTarget = RefObject<ComponentRef<typeof View> | null>;

/**
 * The glass of the card detail, the only one the app has: half clear white, a white edge, no shade and no shadow.
 * With a `target` it also blurs the page that scrolls under it. It has to lie outside that target.
 */
export function GlassSurface({target, style, children}: {target?: GlassTarget; style?: StyleProp<ViewStyle>; children: ReactNode}) {
  return (
    <View style={[styles.surface, style]}>
      {target && dockBlurs && <BlurView pointerEvents="none" blurTarget={target} blurMethod="dimezisBlurViewSdk31Plus"
        intensity={40} blurReductionFactor={2.6} tint="light" style={StyleSheet.absoluteFill} />}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.tint, target && !dockBlurs && styles.dense]} />
      {children}
    </View>
  );
}

/** Round, as large as the close button of a card. */
export function GlassButton({label, selected, target, onPress, children}: {
  label: string; selected?: boolean; target?: GlassTarget; onPress: () => void; children: ReactNode;
}) {
  return (
    <Touch accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected}} onPress={onPress} style={styles.touch}>
      <GlassSurface target={target} style={styles.button}>{children}</GlassSurface>
    </Touch>
  );
}

const styles = StyleSheet.create({
  surface: {borderRadius: ds.radius.full, overflow: 'hidden', alignItems: 'center', justifyContent: 'center'},
  tint: {borderRadius: ds.radius.full, ...glass},
  // Older Android has no fast blur, so nothing may be read through the glass there.
  dense: {backgroundColor: colors.glassDense},
  touch: {borderRadius: ds.radius.full},
  button: {width: ds.size.touch, height: ds.size.touch},
});

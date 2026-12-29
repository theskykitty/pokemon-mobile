import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { pressDepth, pressFade, pressInMotion, reducedReleaseMotion, Touch } from '@/components/collector-motion';
import { Icon } from '@/components/collector-ui';
import { colors, ds, type } from '@/design';
import type { Card } from '@/features/collection/data';

export const cardAspect = 600 / 825;

type CardTapProps = {
  label: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

export function CardTap(props: CardTapProps) {
  if (Platform.OS === 'web') {
    return <Touch accessibilityRole="button" accessibilityLabel={props.label}
      style={props.style} onPress={props.onPress}>{props.children}</Touch>;
  }
  return <NativeCardTap {...props} />;
}

function NativeCardTap({ label, onPress, style, children }: CardTapProps) {
  const reduced = useReducedMotion();
  const pressed = useSharedValue(0);
  const feedback = useAnimatedStyle(() => ({
    opacity: 1 - pressed.value * pressFade,
    transform: [{scale: reduced ? 1 : 1 - pressed.value * pressDepth}],
  }));
  const tap = Gesture.Tap().maxDistance(18).maxDuration(650)
    .onBegin(() => { pressed.value = withTiming(1, pressInMotion); })
    .onEnd((_event, success) => { if (success) scheduleOnRN(onPress); })
    .onFinalize(() => { pressed.value = withTiming(0, reducedReleaseMotion); });

  return (
    <GestureDetector gesture={tap}>
      <Animated.View collapsable={false} accessible accessibilityRole="button" accessibilityLabel={label}
        onAccessibilityTap={() => onPress()} accessibilityActions={[{name: 'activate'}]}
        onAccessibilityAction={({nativeEvent}) => { if (nativeEvent.actionName === 'activate') onPress(); }}
        style={[style, feedback]}>
        {children}
      </Animated.View>
    </GestureDetector>
  );
}

export function CardArtwork({ card, style, fullResolution = false, previewThumbnail = false, priority, onDisplay, onReady }: {
  card: Card;
  style?: StyleProp<ViewStyle>;
  fullResolution?: boolean;
  previewThumbnail?: boolean;
  priority?: 'low' | 'normal' | 'high';
  onDisplay?: () => void;
  onReady?: () => void;
}) {
  const keepThumbnail = previewThumbnail && !!card.image && !!card.fullImage && card.fullImage !== card.image;
  const preferred = fullResolution && !keepThumbnail ? card.fullImage ?? card.image : card.image;
  const [unavailable, setUnavailable] = useState<{id: string; source: typeof preferred} | null>(null);
  const preferredFailed = unavailable?.id === card.id && unavailable.source === preferred;
  const source = unavailable?.id === card.id && unavailable.source === undefined
    ? undefined : preferredFailed ? (preferred === card.image ? undefined : card.image) : preferred;

  useEffect(() => {
    if (!source) {
      onReady?.();
      onDisplay?.();
    }
  }, [onDisplay, onReady, source]);

  return (
    <View style={[styles.artwork, style, !source && styles.placeholder]}>
      {source ? (
        <Image source={source} recyclingKey={card.id} contentFit="contain" cachePolicy="memory-disk" priority={priority}
          allowDownscaling={keepThumbnail || !fullResolution} onDisplay={onDisplay} onLoad={onReady}
          onError={() => {
            if (source !== preferred) {
              setUnavailable({id: card.id, source: undefined});
            } else {
              setUnavailable({id: card.id, source: preferred});
            }
          }}
          style={StyleSheet.absoluteFill} />
      ) : <Icon name="collection" size={ds.icon.xl} color={colors.faint} />}
      {keepThumbnail && fullResolution && <Image source={card.fullImage} recyclingKey={card.id}
        contentFit="contain" cachePolicy="memory-disk" priority={priority} transition={140}
        style={StyleSheet.absoluteFill} />}
    </View>
  );
}

type CardRowProps = {
  card: Card;
  onPress: () => void;
  caption?: string;
  amount?: string;
  captionColor?: string;
  style?: StyleProp<ViewStyle>;
  artworkPriority?: 'low' | 'normal' | 'high';
};

export function CardRow({ card, onPress, caption, amount, captionColor, style, artworkPriority }: CardRowProps) {
  return (
    <CardTap label={`${card.name}, ${card.set}, ${card.number}`} onPress={onPress} style={[styles.row, style]}>
      <View>
        <CardArtwork card={card} priority={artworkPriority} />
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.outline]} />
      </View>
      <View style={styles.identity}>
        <Text numberOfLines={1} style={type.row}>{card.name}</Text>
        <Text numberOfLines={1} style={type.meta}>{card.set} · {card.number}</Text>
      </View>
      {(amount || caption) && (
        <View style={styles.value}>
          {amount && <Text style={[type.row, styles.numbers]}>{amount}</Text>}
          {caption && <Text style={[type.meta, styles.numbers, captionColor && { color: captionColor }]}>{caption}</Text>}
        </View>
      )}
    </CardTap>
  );
}

const styles = StyleSheet.create({
  artwork: { width: 34, aspectRatio: cardAspect, borderRadius: ds.radius.artTiny, overflow: 'hidden' },
  outline: { borderRadius: ds.radius.artTiny, borderWidth: 1, borderColor: colors.edge },
  numbers: { fontVariant: ['tabular-nums'] },
  placeholder: { backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  row: { minHeight: 63, flexDirection: 'row', alignItems: 'center', gap: ds.space.md },
  identity: { flex: 1, minWidth: 0, gap: ds.space.hair },
  value: { alignItems: 'flex-end', gap: ds.space.hair },
});

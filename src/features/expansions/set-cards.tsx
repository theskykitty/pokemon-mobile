import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { easeOut, Touch } from '@/components/collector-motion';
import { Icon } from '@/components/collector-ui';
import { colors, ds, shadows, type } from '@/design';
import type { Card } from '@/features/collection/data';
import { CardArtwork, CardTap } from '@/features/collector/cards';
import { marketValue } from '@/features/collector/market-data';
import { WishlistButton } from '@/features/collector/wishlist';
import { wholePrice } from '@/features/statistics/change-text';

import { cardNumber } from './sets';

export function SetCardTile({card, owned, faded, onOpen}: {card: Card; owned: boolean; faded: boolean; onOpen: (id: string) => void}) {
  const number = cardNumber(card.number);
  const price = wholePrice(marketValue(card));
  return (
    <CardTap label={`${card.name}, ${number}, ${owned ? 'owned' : 'missing'}, ${price}`} style={styles.tile} onPress={() => onOpen(card.id)}>
      <View style={styles.tileEdge}>
        <CardArtwork card={card} style={[styles.tileImage, faded && styles.faded]} />
      </View>
      <Text numberOfLines={1} style={[type.row, faded && styles.fadedText]}>{card.name}</Text>
      <View style={styles.tileMeta}>
        <Text numberOfLines={1} style={[type.meta, styles.numbers, styles.tileNumber]}>{number}</Text>
        <Text numberOfLines={1} style={[type.meta, styles.numbers]}>{price}</Text>
      </View>
    </CardTap>
  );
}

/** Adds at once without opening the card. The heart is only for cards that are not owned. */
export function SetCardRow({card, quantity, faded, onOpen, onAdd}: {
  card: Card; quantity: number; faded: boolean;
  onOpen: (id: string) => void; onAdd: (card: Card) => void;
}) {
  const number = cardNumber(card.number);
  return (
    <View style={styles.row}>
      <Touch accessibilityRole="button" accessibilityLabel={`${card.name}, ${number}, ${quantity > 0 ? `${quantity} owned` : 'missing'}`}
        style={styles.rowIdentity} onPress={() => onOpen(card.id)}>
        <CardArtwork card={card} style={[styles.rowImage, faded && styles.faded]} />
        <View style={styles.rowText}>
          <Text numberOfLines={2} style={[type.row, faded && styles.fadedText]}>{card.name}</Text>
          <Text numberOfLines={1} style={[type.meta, styles.numbers]}>{number} · {wholePrice(marketValue(card))}{quantity > 0 ? ` · ${quantity} owned` : ''}</Text>
        </View>
      </Touch>
      {quantity === 0 && <WishlistButton id={card.id} label={card.name} iconSize={22} style={styles.heart} />}
      <QuickAddButton owned={quantity > 0} label={`Add ${quantity > 0 ? 'another' : 'a'} copy of ${card.name}`} onPress={() => onAdd(card)} />
    </View>
  );
}

/** The plus of a missing card, a check that stays once it is owned. Taps on the check add more copies. */
function QuickAddButton({owned, label, onPress}: {owned: boolean; label: string; onPress: () => void}) {
  const reduced = useReducedMotion();
  const done = useSharedValue(owned ? 1 : 0);
  const pulse = useSharedValue(1);
  useEffect(() => {
    done.set(reduced ? Number(owned) : withTiming(Number(owned), {duration: ds.motion.change, easing: easeOut}));
  }, [done, owned, reduced]);
  const circle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(done.get(), [0, 1], [colors.surface, colors.ink]), transform: [{scale: pulse.get()}],
  }));
  const plus = useAnimatedStyle(() => ({opacity: 1 - done.get(), transform: [{scale: reduced ? 1 : 1 - done.get() * 0.4}]}));
  const check = useAnimatedStyle(() => ({opacity: done.get(), transform: [{scale: reduced ? 1 : 0.6 + done.get() * 0.4}]}));

  function press() {
    // The check is already there, so another copy answers with a pulse.
    if (owned && !reduced) pulse.set(withSequence(withTiming(1.14, {duration: 110, easing: easeOut}), withTiming(1, {duration: ds.motion.change, easing: easeOut})));
    onPress();
  }

  return (
    <Touch accessibilityRole="button" accessibilityLabel={label} onPress={press} style={styles.add}>
      <Animated.View style={[styles.addCircle, circle]}>
        <Animated.View style={plus}><Icon name="plus" size={ds.icon.lg} /></Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, styles.center, check]}><Icon name="check" size={ds.icon.md} color={colors.background} /></Animated.View>
      </Animated.View>
    </Touch>
  );
}

const styles = StyleSheet.create({
  faded: {opacity: 0.32},
  fadedText: {color: colors.muted},
  numbers: {fontVariant: ['tabular-nums']},
  center: {alignItems: 'center', justifyContent: 'center'},
  tile: {flex: 1, gap: ds.space.xxs, minWidth: 0},
  tileEdge: {borderRadius: ds.radius.art, boxShadow: shadows.card},
  tileImage: {width: '100%', aspectRatio: 312 / 435, borderRadius: ds.radius.art},
  tileMeta: {flexDirection: 'row', justifyContent: 'space-between', gap: ds.space.xxs},
  tileNumber: {flexShrink: 1},
  row: {flexDirection: 'row', alignItems: 'center', minHeight: 84},
  rowIdentity: {flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: ds.space.lg, paddingVertical: ds.space.sm},
  rowImage: {width: 48, borderRadius: ds.radius.artTiny},
  rowText: {flex: 1, minWidth: 0, gap: ds.space.hair},
  heart: {backgroundColor: 'transparent'},
  // The circle ends on the page margin, the touch area grows to the left.
  add: {width: ds.size.touch, height: ds.size.touch, alignItems: 'flex-end', justifyContent: 'center'},
  addCircle: {width: 38, height: 38, borderRadius: ds.radius.full, alignItems: 'center', justifyContent: 'center'},
});

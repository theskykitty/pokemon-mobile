import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { easeOut, Touch } from '@/components/collector-motion';
import { Icon, IconButton } from '@/components/collector-ui';
import { colors, ds, shadows, type } from '@/design';
import { formatPrice, variantLabels, type Card } from '@/features/collection/data';
import type { OwnedEntry, TakenEntry } from '@/features/collection/ownership';
import { dayText } from '@/features/collection/purchase-day';

import { VariantArtwork } from './card-foil';
import { cardAspect, CardArtwork } from './cards';
import { ConditionBadge } from './condition-badge';

const binSize = 48;
const slide = binSize + 8;
const listGap = 8;
const rowHeight = 78;
const slideMotion = {duration: ds.motion.resize, easing: easeOut};
const thumbWidth = 38;
const layerRise = 3;
const layerInset = 3;
const hintKey = 'pokemon-collection/swipe-hint/v1';

/** Copies deleted while the panel is open. */
export type TakenCopies = {
  key: string;
  /** Only the copies that were taken, for Undo. */
  entry: TakenEntry;
  /** Nothing was left of the group. */
  whole: boolean;
  /** Still being saved, the group may be in the collection for a moment. */
  saving?: boolean;
  /** Undone into a group that has its own row, so this one closes. */
  leaving?: boolean;
};
export type CopyRowItem = {key: string; entry: OwnedEntry; taken?: TakenCopies};

/** Owned copies grouped by variant, condition and price. A swipe to the left uncovers the bin behind a row. */
export function OwnedCopies({card, rows, onEdit, onRemove, onUndo, onGone}: {
  card: Card;
  rows: readonly CopyRowItem[];
  onEdit: (entry: OwnedEntry) => void;
  onRemove: (entry: OwnedEntry) => void;
  onUndo: (taken: TakenCopies) => void;
  /** The row of undone copies has closed. */
  onGone: (key: string) => void;
}) {
  const [openId, setOpenId] = useState<string>();
  const [hinting, setHinting] = useState(false);
  const reduced = useReducedMotion();

  // The very first time, one row gives way for a moment to show that something is behind it.
  useEffect(() => {
    if (reduced) return;
    let active = true;
    void AsyncStorage.getItem(hintKey).then((seen) => {
      if (!active || seen) return;
      setHinting(true);
      return AsyncStorage.setItem(hintKey, '1');
    }).catch(() => undefined);
    return () => { active = false; };
  }, [reduced]);

  return (
    <View style={styles.list}>
      {rows.map(({key, entry, taken}, index) => <CopyRow key={key} card={card} entry={entry} taken={taken} open={!taken && openId === entry.id}
        hinting={hinting && index === 0}
        onGrab={() => setOpenId((current) => current === entry.id ? current : undefined)}
        onOpen={(open) => setOpenId((current) => open ? entry.id : current === entry.id ? undefined : current)}
        onEdit={() => onEdit(entry)}
        onRemove={() => { setOpenId(undefined); onRemove(entry); }}
        onUndo={() => { if (taken) onUndo(taken); }}
        onGone={onGone} />)}
    </View>
  );
}

/** One of the copies behind the front card. It slides out from under it when a copy is added. */
function StackLayer({card, depth, shown}: {card: Card; depth: number; shown: boolean}) {
  const reduced = useReducedMotion();
  const out = useSharedValue(shown ? 1 : 0);
  useEffect(() => {
    out.set(reduced ? (shown ? 1 : 0) : withTiming(shown ? 1 : 0, {duration: ds.motion.change, easing: easeOut}));
  }, [out, reduced, shown]);
  const motion = useAnimatedStyle(() => ({opacity: out.get(), transform: [{translateY: -layerRise * depth * out.get()}]}));
  const width = thumbWidth - layerInset * 2 * depth;
  return (
    <Animated.View style={[styles.layer, {left: layerInset * depth, width}, motion]}>
      <View style={styles.layerClip}>
        <CardArtwork card={card} style={{width}} />
        <View style={[StyleSheet.absoluteFill, {backgroundColor: colors.ink, opacity: 0.12 * depth}]} />
      </View>
    </Animated.View>
  );
}

/** The copy as it looks, on a small stack when there are more of them. The front card never moves. */
function CopyThumbnail({card, entry, faded}: {card: Card; entry: OwnedEntry; faded: boolean}) {
  return (
    <View style={[styles.thumb, faded && styles.faded]}>
      <StackLayer card={card} depth={2} shown={entry.quantity > 2} />
      <StackLayer card={card} depth={1} shown={entry.quantity > 1} />
      <View style={styles.front}><VariantArtwork card={card} variant={entry.variant} width={thumbWidth} /></View>
    </View>
  );
}

/** Closes a row together with the gap below it, so the panel follows without a jump. */
function useClosingRow(taken: TakenCopies | undefined, onGone: (key: string) => void) {
  const reduced = useReducedMotion();
  const natural = useSharedValue(0);
  const closed = useSharedValue(0);
  const key = taken?.key;
  const leaving = taken?.leaving ?? false;
  useEffect(() => {
    if (!leaving || key === undefined) return;
    if (reduced) onGone(key);
    else closed.set(withTiming(1, slideMotion, (finished) => { if (finished) scheduleOnRN(onGone, key); }));
  }, [closed, key, leaving, onGone, reduced]);
  const style = useAnimatedStyle(() => ({
    height: closed.get() === 0 ? 'auto' : natural.get() * (1 - closed.get()),
    marginBottom: -listGap * closed.get(),
    opacity: 1 - closed.get(),
  }));
  return {style, natural, onLayout: ({nativeEvent}: LayoutChangeEvent) => { if (!leaving) natural.set(nativeEvent.layout.height); }};
}

function CopyRow({card, entry, taken, open, hinting, onGrab, onOpen, onEdit, onRemove, onUndo, onGone}: {
  card: Card; entry: OwnedEntry; taken?: TakenCopies; open: boolean; hinting: boolean;
  onGrab: () => void; onOpen: (open: boolean) => void;
  onEdit: () => void; onRemove: () => void; onUndo: () => void; onGone: (key: string) => void;
}) {
  const removed = taken !== undefined;
  const closing = useClosingRow(taken, onGone);
  const reveal = useSharedValue(0);
  const start = useSharedValue(0);
  const sliding = useSharedValue(false);
  useEffect(() => { reveal.set(withTiming(open ? 1 : 0, slideMotion)); }, [open, reveal]);
  useEffect(() => {
    if (hinting) reveal.set(withDelay(420, withSequence(withTiming(0.55, slideMotion), withDelay(260, withTiming(0, slideMotion)))));
  }, [hinting, reveal]);

  const pan = Gesture.Pan().enabled(!removed).maxPointers(1).activeOffsetX([-8, 8]).failOffsetY([-10, 10])
    .onStart(() => {
      sliding.set(true);
      start.set(reveal.get());
      scheduleOnRN(onGrab);
    })
    .onUpdate(({translationX}) => { reveal.set(Math.max(0, Math.min(1, start.get() - translationX / slide))); })
    .onFinalize(({velocityX}) => {
      if (!sliding.get()) return;
      sliding.set(false);
      const opens = velocityX < -500 || (velocityX <= 500 && reveal.get() > 0.45);
      reveal.set(withTiming(opens ? 1 : 0, slideMotion));
      scheduleOnRN(onOpen, opens);
    });

  // A row made higher by a price on its own line stays that high when its copies are taken.
  const {natural} = closing;
  const row = useAnimatedStyle(() => ({
    minHeight: removed ? Math.max(rowHeight, natural.get()) : rowHeight,
    transform: [{translateX: -slide * reveal.get()}],
  }));
  const bin = useAnimatedStyle(() => ({opacity: reveal.get(), transform: [{scale: 0.6 + 0.4 * reveal.get()}]}));
  const name = variantLabels[entry.variant];
  const price = entry.purchasePriceHalere === undefined ? undefined : formatPrice(entry.purchasePriceHalere);
  const bought = entry.purchasedOn && dayText(entry.purchasedOn);
  const details = [entry.condition, price, bought && `bought ${bought}`].filter(Boolean).join(', ');
  const takenText = entry.quantity > 1 ? `${entry.quantity} copies removed` : 'Removed';
  const removeLabel = entry.quantity > 1 ? `Remove all ${entry.quantity} copies` : 'Remove copy';

  return (
    <Animated.View onLayout={closing.onLayout} style={[taken?.leaving && styles.closing, closing.style]}>
      {!removed && <Animated.View pointerEvents={open ? 'auto' : 'none'} accessibilityElementsHidden={!open}
        importantForAccessibility={open ? 'auto' : 'no-hide-descendants'} style={[styles.bin, bin]}>
        <Touch accessibilityRole="button" accessibilityLabel={removeLabel} onPress={onRemove} style={styles.binButton}>
          <Icon name="trash-2" size={ds.icon.md} color={colors.negative} />
        </Touch>
      </Animated.View>}
      <GestureDetector gesture={pan}>
        <Animated.View collapsable={false} style={[styles.row, row]}>
          <Touch accessibilityRole="button" disabled={removed} accessibilityLabel={removed ? `${name}, ${takenText.toLowerCase()}` : `Edit ${name}, ${details}, ${entry.quantity} owned`}
            accessibilityActions={removed ? undefined : [{name: 'remove', label: removeLabel}]}
            onAccessibilityAction={({nativeEvent}) => { if (nativeEvent.actionName === 'remove') onRemove(); }}
            onPress={onEdit} style={styles.copy}>
            <CopyThumbnail card={card} entry={entry} faded={removed} />
            <View importantForAccessibility="no-hide-descendants" style={styles.text}>
              <View style={styles.heading}>
                <Text numberOfLines={1} style={[type.row, styles.name, removed && styles.muted]}>{name}</Text>
                {bought && <Text numberOfLines={1} style={type.meta}>{bought}</Text>}
              </View>
              {removed ? <Text numberOfLines={2} style={type.meta}>{takenText}</Text>
                : <View style={styles.details}>
                  <ConditionBadge full condition={entry.condition} />
                  {price && <Text numberOfLines={1} style={[type.meta, styles.price]}>{price}</Text>}
                </View>}
            </View>
          </Touch>
          {taken ? <Touch accessibilityRole="button" accessibilityLabel={`Undo removing ${name}`} onPress={onUndo} style={styles.undo}>
            <Text style={type.row}>Undo</Text>
          </Touch> : <>
            <Text importantForAccessibility="no" accessibilityElementsHidden numberOfLines={1} style={styles.quantity}>×{entry.quantity}</Text>
            {/* The row itself opens the same form, a screen reader needs to hear it only once. */}
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.edit}>
              <IconButton name="edit-2" label={`Edit ${name}`} iconSize={ds.icon.md} onPress={onEdit} style={styles.editButton} />
            </View>
          </>}
          {open && <Pressable accessible={false} importantForAccessibility="no" onPress={() => onOpen(false)} style={StyleSheet.absoluteFill} />}
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  list: {gap: listGap},
  closing: {overflow: 'hidden'},
  row: {minHeight: rowHeight, borderRadius: ds.radius.group, paddingLeft: ds.space.lg, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface},
  copy: {flex: 1, minWidth: 0, minHeight: rowHeight, flexDirection: 'row', alignItems: 'center', gap: ds.space.md, paddingVertical: ds.space.sm},
  text: {flex: 1, minWidth: 0, gap: ds.space.xxs},
  heading: {flexDirection: 'row', alignItems: 'baseline', gap: ds.space.xs},
  name: {flexShrink: 1},
  // A price that does not fit next to a long condition goes under it.
  details: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: ds.space.xs, rowGap: ds.space.xxs},
  price: {flexShrink: 1},
  thumb: {width: thumbWidth},
  faded: {opacity: 0.4},
  front: {borderRadius: ds.radius.artTiny, boxShadow: shadows.card},
  layer: {position: 'absolute', top: 0, aspectRatio: cardAspect, borderRadius: ds.radius.artTiny, boxShadow: shadows.card},
  layerClip: {flex: 1, borderRadius: ds.radius.artTiny, overflow: 'hidden', backgroundColor: colors.surface},
  muted: {color: colors.muted},
  quantity: {...ds.font.count, marginLeft: ds.space.sm, color: colors.ink, fontVariant: ['tabular-nums']},
  // The pencil itself ends 16 from the edge of the row, like the text on the other side.
  edit: {marginRight: 3},
  editButton: {backgroundColor: 'transparent'},
  undo: {minHeight: ds.size.touch, justifyContent: 'center', paddingHorizontal: ds.space.lg},
  bin: {position: 'absolute', right: 0, top: 0, bottom: 0, justifyContent: 'center'},
  binButton: {width: binSize, height: binSize, borderRadius: binSize / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.negativeTint},
});

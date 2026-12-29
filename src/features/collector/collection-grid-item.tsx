import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, ds, shadows, type } from '@/design';
import { conditions, variantLabels, type Card, type Condition } from '@/features/collection/data';
import type { OwnedEntry } from '@/features/collection/ownership';

import { CardHold } from './card-hold';
import { cardAspect, CardArtwork } from './cards';
import { conditionBadges } from './condition-badge';

const layerRise = 5;
const layerInset = 7;
const maxLayers = 2;
/** Room kept above every card, so cards with and without a stack stay in line. */
const stackSpace = layerRise * maxLayers;

const artworkRadius = 9;
const badgeSize = 22;
const dotSize = 10;
const groupGap = 4;
const badgeInset = 3;

type Finish = 'plain' | 'H' | 'R';

/** Holofoil needs its mark only on cards that also come without foil. Every reverse pattern counts as R. */
function finishOf(card: Card, {variant}: OwnedEntry): Finish {
  if (variant === 'Normal') return 'plain';
  if (variant === 'Holofoil') return card.variants.includes('Normal') ? 'H' : 'plain';
  return 'R';
}

type Group = {finish: Finish; condition: Condition; count: number};

const amountLabel = ({count, finish}: Group) => `${count}${finish === 'plain' ? '' : finish}`;
/** Badge text has a fixed size, so its width is known without measuring. */
const restWidth = (label: string) => Math.max(badgeSize, label.length * 8 + 8);
const groupWidth = (group: Group) => amountLabel(group).length * 8 + 19 + dotSize;

/** As many groups as fit on one line. The rest is counted in the last circle. */
function fitGroups(groups: readonly Group[], width: number) {
  const available = width - badgeInset * 2;
  for (let shown = groups.length; shown > 1; shown--) {
    const used = groups.slice(0, shown).reduce((sum, group) => sum + groupWidth(group), groupGap * (shown - 1));
    const rest = shown < groups.length ? groupGap + restWidth(`+${groups.length - shown}`) : 0;
    if (used + rest <= available) return groups.slice(0, shown);
  }
  return groups.slice(0, 1);
}

function total(copies: readonly OwnedEntry[]) {
  return copies.reduce((sum, {quantity}) => sum + quantity, 0);
}

/** The top edge of a copy lying behind the front card. Narrower with depth, so the stack never leaves its column. */
function StackLayer({card, depth, width}: {card: Card; depth: number; width: number}) {
  const layerWidth = width - layerInset * 2 * depth;
  return (
    <View style={[styles.layer, {left: layerInset * depth, top: stackSpace - layerRise * depth, width: layerWidth}]}>
      <View style={styles.layerClip}>
        <CardArtwork card={card} style={{width: layerWidth, borderRadius: artworkRadius}} />
        <View style={[StyleSheet.absoluteFill, {backgroundColor: colors.ink, opacity: 0.1 * depth}]} />
      </View>
    </View>
  );
}

/** An owned card, stacked when there are more copies, with a pill per group of copies on its lower edge: how many of a finish and a dot in the color of their condition. */
export const CollectionGridItem = memo(function CollectionGridItem({card, copies, width, onOpen, onManage}: {
  card: Card; copies: readonly OwnedEntry[]; width: number; onOpen: (card: Card) => void; onManage: (card: Card) => void;
}) {
  const layers = Math.min(maxLayers, total(copies) - 1);
  const groups = (['plain', 'H', 'R'] as const).flatMap((finish) => conditions.flatMap((condition) => {
    const count = total(copies.filter((entry) => entry.condition === condition && finishOf(card, entry) === finish));
    return count > 0 ? [{finish, condition, count}] : [];
  }));
  const shown = fitGroups(groups, width);
  const owned = copies.map(({quantity, variant, condition}) => `${quantity} ${variantLabels[variant]} ${condition}`).join(', ');
  return (
    <CardHold label={`${card.name}, ${card.set}, ${card.number}, owned: ${owned}`} holdLabel="Your copies"
      onPress={() => onOpen(card)} onHold={() => onManage(card)} style={{width}}>
      <View style={styles.stack}>
        {layers > 1 && <StackLayer card={card} depth={2} width={width} />}
        {layers > 0 && <StackLayer card={card} depth={1} width={width} />}
        <View style={styles.edge}>
          <CardArtwork card={card} fullResolution previewThumbnail style={styles.artwork} />
          {!card.image && !card.fullImage && <Text numberOfLines={2} style={[type.row, styles.name]}>{card.name}</Text>}
          <View pointerEvents="none" style={styles.badges}>
            {shown.map((group) => (
              <View key={`${group.finish}-${group.condition}`} style={[styles.badge, styles.group, group.finish === 'R' && styles.reverse]}>
                <Text allowFontScaling={false} style={[styles.label, group.finish === 'R' && styles.reverseLabel]}>{amountLabel(group)}</Text>
                <View style={[styles.dot, {backgroundColor: conditionBadges[group.condition].dot}]} />
              </View>
            ))}
            {shown.length < groups.length && <View style={styles.badge}>
              <Text allowFontScaling={false} style={styles.label}>{`+${groups.length - shown.length}`}</Text>
            </View>}
          </View>
        </View>
      </View>
    </CardHold>
  );
});

const styles = StyleSheet.create({
  stack: {paddingTop: stackSpace},
  layer: {position: 'absolute', aspectRatio: cardAspect, borderRadius: artworkRadius, boxShadow: shadows.card},
  layerClip: {flex: 1, borderRadius: artworkRadius, overflow: 'hidden', backgroundColor: colors.surface},
  edge: {borderRadius: artworkRadius, boxShadow: shadows.card},
  artwork: {width: '100%', borderRadius: artworkRadius},
  name: {position: 'absolute', top: 12, left: 12, right: 12, textAlign: 'center'},
  badges: {position: 'absolute', left: badgeInset, right: badgeInset, bottom: badgeInset, flexDirection: 'row', gap: groupGap},
  badge: {
    minWidth: badgeSize, height: badgeSize, borderRadius: badgeSize / 2, paddingHorizontal: ds.space.xxs, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.ink, boxShadow: shadows.badge,
  },
  group: {flexDirection: 'row', gap: ds.space.xxs, paddingLeft: ds.space.sm, paddingRight: (badgeSize - dotSize) / 2},
  // Reverse holo is the same pill with its colors turned around.
  reverse: {backgroundColor: colors.background},
  reverseLabel: {color: colors.ink},
  dot: {width: dotSize, height: dotSize, borderRadius: dotSize / 2},
  label: {...ds.font.badge, color: colors.background, includeFontPadding: false, fontVariant: ['tabular-nums']},
});

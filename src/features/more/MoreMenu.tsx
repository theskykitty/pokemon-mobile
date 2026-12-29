import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, type SharedValue } from 'react-native-reanimated';

import { Avatar } from '@/components/avatar';
import { Touch } from '@/components/collector-motion';
import { Icon } from '@/components/collector-ui';
import { UpcomingBadge } from '@/components/upcoming-badge';
import { colors, ds, shadows, type } from '@/design';
import { formatPrice } from '@/features/collection/data';
import { useOwnership } from '@/features/collection/ownership';
import { collectionValue, holdingsFor } from '@/features/collector/holdings';
import { useWishlist } from '@/features/collector/wishlist';

import { isUpcoming, menuDestinations, MoreIcon, openPage } from './shared';

type MenuPage = (typeof menuDestinations)[number]['key'] | 'profile';

/** The lighter dark behind a selected item, in the bar and in this menu. */
export const dockSelected = colors.dockSelected;
// Small text needs more contrast than `soft` gives on the selected fill.
const secondary = colors.dockMuted;
const inset = 8;
const profileHeight = 64;
const rowHeight = 50;
const dividerHeight = 13;
const closedHeight = 64;
const menuHeight = inset * 2 + profileHeight + dividerHeight + rowHeight * menuDestinations.length;

export function MoreMenu({open, pathname, activePath, onOpen, progress, onClose, left, right, bottom, availableHeight}: {
  /** The page on screen, and the one whose item is highlighted. They differ on the page of a Pokémon and the like. */
  open: boolean; pathname: string; activePath: string; onOpen: (path: string) => void; progress: SharedValue<number>; onClose: () => void;
  left: number; right: number; bottom: number; availableHeight: number;
}) {
  const reduced = useReducedMotion();
  const {entries} = useOwnership();
  const {ids} = useWishlist();
  const summary = useMemo(() => {
    const holdings = holdingsFor(entries);
    return `${holdings.length} ${holdings.length === 1 ? 'card' : 'cards'} · ${formatPrice(collectionValue(holdings))}`;
  }, [entries]);
  const height = Math.max(closedHeight, Math.min(menuHeight, availableHeight));
  const shade = useAnimatedStyle(() => ({opacity: progress.get()}));
  const shell = useAnimatedStyle(() => {
    const time = progress.get();
    return {
      height: reduced ? height : interpolate(time, [0, 1], [closedHeight, height]),
      opacity: reduced ? time : interpolate(time, [0, 0.26, 1], [0, 0.94, 1]),
    };
  });
  const inner = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.35, 1], [0, 0, 1]),
  }));

  function selectPage(page: MenuPage, path: string) {
    onOpen(path);
    // A new path closes the menu by itself, so the highlight stays on More.
    if (pathname === path) onClose();
    else openPage(page);
  }

  return (
    <>
      <Animated.View pointerEvents={open ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, styles.shade, shade]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close More menu" onPress={onClose} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View pointerEvents={open ? 'auto' : 'none'}
        importantForAccessibility={open ? 'auto' : 'no-hide-descendants'} accessibilityElementsHidden={!open}
        style={[styles.shell, {left, right, bottom}, shell]}>
        <View style={styles.clip}>
          <Animated.View style={[styles.body, {height}, inner]}>
            <ScrollView bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
              <Touch accessibilityRole="button" accessibilityState={{selected: activePath === '/more/profile'}}
                onPress={() => selectPage('profile', '/more/profile')} style={[styles.profile, activePath === '/more/profile' && styles.selected]}>
                <Avatar />
                <View style={styles.identity}>
                  <Text style={[type.row, styles.label]}>Personal</Text>
                  <Text numberOfLines={1} style={[type.meta, styles.summary]}>{summary}</Text>
                </View>
                {isUpcoming('profile') && <UpcomingBadge />}
                <Icon name="chevron-right" size={ds.icon.md} color={colors.soft} />
              </Touch>
              <View style={styles.divider} />
              {menuDestinations.map(({key, path, label, icon}) => {
                const selected = activePath === path;
                return (
                  <Touch key={key} accessibilityRole="button" accessibilityState={{selected}}
                    onPress={() => selectPage(key, path)} style={[styles.row, selected && styles.selected]}>
                    <MoreIcon name={icon} size={ds.icon.xxl} color={colors.background} />
                    <Text style={[type.control, styles.identity, styles.label]}>{label}</Text>
                    {isUpcoming(key) && <UpcomingBadge />}
                    {key === 'wishlist' && ids.length > 0 && <Text style={styles.count}>{ids.length}</Text>}
                  </Touch>
                );
              })}
            </ScrollView>
          </Animated.View>
        </View>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  shade: {zIndex: 25, backgroundColor: colors.scrim},
  shell: {position: 'absolute', zIndex: 31, borderRadius: ds.radius.sheet, boxShadow: shadows.menu},
  clip: {flex: 1, overflow: 'hidden', borderRadius: ds.radius.sheet, backgroundColor: colors.ink},
  body: {position: 'absolute', left: 0, right: 0, bottom: 0},
  content: {padding: inset},
  profile: {height: profileHeight, flexDirection: 'row', alignItems: 'center', gap: ds.space.md, paddingHorizontal: ds.space.md, borderRadius: ds.radius.panel},
  identity: {flex: 1, minWidth: 0},
  label: {color: colors.background},
  summary: {color: secondary, fontVariant: ['tabular-nums']},
  divider: {height: 1, backgroundColor: colors.onDarkSurface, marginHorizontal: ds.space.lg, marginVertical: ds.space.xs},
  row: {height: rowHeight, flexDirection: 'row', alignItems: 'center', gap: ds.space.xl, paddingHorizontal: ds.space.xl, borderRadius: ds.radius.panel},
  count: {...ds.font.secondary, color: secondary, fontVariant: ['tabular-nums']},
  selected: {backgroundColor: dockSelected},
});

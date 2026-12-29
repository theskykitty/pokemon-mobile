import { createContext, useContext, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { easeOut, settle, Touch } from '@/components/collector-motion';
import { Icon } from '@/components/collector-ui';
import { colors, ds } from '@/design';

import { useSavedIds, wishlistKey, type SavedIds } from './saved-ids';

const WishlistContext = createContext<SavedIds | null>(null);

/** Ids of wished cards, the oldest first. */
export function WishlistProvider({children}: {children: ReactNode}) {
  const wishlist = useSavedIds(wishlistKey, 'Wishlist unavailable');
  return <WishlistContext.Provider value={wishlist}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const wishlist = useContext(WishlistContext);
  if (wishlist === null) throw new Error('useWishlist requires a WishlistProvider');
  return wishlist;
}

export function WishlistButton({id, label, style, iconSize = 24, order}: {
  id: string; label: string; style?: ViewStyle; iconSize?: number; order?: readonly string[];
}) {
  const {ids, toggle} = useWishlist();
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const beat = useAnimatedStyle(() => ({transform: [{scale: scale.get()}]}));
  const selected = ids.includes(id);

  function press() {
    if (!reduced) scale.set(withSequence(withTiming(0.8, {duration: 70, easing: easeOut}), withSpring(1, settle)));
    toggle(id, order);
  }

  return (
    <Touch accessibilityRole="button" accessibilityState={{selected}} onPress={press}
      accessibilityLabel={selected ? `Remove ${label} from wishlist` : `Add ${label} to wishlist`}
      style={[styles.button, selected && styles.selected, style]}>
      {/* Both hearts stay loaded, so the change never waits for an icon. */}
      <Animated.View style={beat}>
        <View style={selected && styles.hidden}><Icon name="heart" size={iconSize} /></View>
        <View style={[StyleSheet.absoluteFill, !selected && styles.hidden]}><Icon name="heart-filled" size={iconSize} color={colors.wish} /></View>
      </Animated.View>
    </Touch>
  );
}

const styles = StyleSheet.create({
  button: {width: ds.size.touch, height: ds.size.touch, borderRadius: ds.radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface},
  selected: {backgroundColor: colors.selected},
  hidden: {opacity: 0},
});

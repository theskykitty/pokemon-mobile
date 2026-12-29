import { router, useRoute } from 'expo-router';
import { useNavigationState } from 'expo-router/react-navigation';
import { useState } from 'react';
import { FlatList, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, withTiming } from 'react-native-reanimated';

import { easeOut } from '@/components/collector-motion';
import { ActionButton, Icon } from '@/components/collector-ui';
import { TabEntrance } from '@/components/tab-entrance';
import { colors, ds, shadows, type } from '@/design';
import { getCard, type Card } from '@/features/collection/data';
import { PageHeader } from '@/features/more/MorePage';
import { useOwnedCards } from '@/features/tracking/progress';

import { CardArtwork, CardTap } from './cards';
import { useDockClearance } from './navigation';
import { useWishlist, WishlistButton } from './wishlist';

const gutter = ds.space.page;
const columnGap = ds.space.lg;

/** Removed items keep their place until the page is left, so nothing jumps and the heart can bring them back. */
function useShownWishes() {
  const {ids} = useWishlist();
  const {key} = useRoute();
  const onScreen = useNavigationState((state) => state.routes[state.index]?.key === key);
  const [shown, setShown] = useState(ids);
  if (shown !== ids) {
    if (!onScreen) setShown(ids);
    else {
      const known = new Set(shown);
      const added = ids.filter((id) => !known.has(id));
      if (added.length) setShown([...shown, ...added]);
    }
  }
  return {ids, shown};
}

export function WishlistPage() {
  const dockClearance = useDockClearance();
  const {width} = useWindowDimensions();
  const {ids, shown} = useShownWishes();
  const owned = useOwnedCards();
  const saved = new Set(ids);
  // A card that got into the collection is done here, it leaves without waiting for the page to close.
  const items = shown.flatMap((id) => (saved.has(id) || !owned.has(id)) && getCard(id) || []).reverse();
  const tileWidth = (Math.min(width, 600) - gutter * 2 - columnGap) / 2;

  return (
    <FlatList data={items} keyExtractor={(card) => card.id} numColumns={2} style={styles.list}
      showsVerticalScrollIndicator={false} initialNumToRender={4} maxToRenderPerBatch={4} windowSize={5}
      columnWrapperStyle={styles.row} contentContainerStyle={[styles.content, {paddingBottom: dockClearance}]}
      ListHeaderComponentStyle={styles.header}
      ListHeaderComponent={<TabEntrance order={0}><PageHeader title="Wishlist" /></TabEntrance>}
      ListEmptyComponent={<TabEntrance order={1} style={styles.empty}>
        <Icon name="heart" size={28} color={colors.soft} />
        <Text style={type.section}>Nothing saved yet</Text>
        <ActionButton label="Search" icon="search" onPress={() => router.push('/search')} style={styles.emptyAction} />
      </TabEntrance>}
      renderItem={({item, index}) => <TabEntrance order={1 + Math.floor(index / 2)} style={{width: tileWidth}}>
        <WishTile card={item} order={shown} />
      </TabEntrance>}
    />
  );
}

function WishTile({card, order}: {card: Card; order: readonly string[]}) {
  const {ids} = useWishlist();
  const reduced = useReducedMotion();
  const saved = ids.includes(card.id);
  const presence = useAnimatedStyle(() => {
    const opacity = saved ? 1 : 0.35;
    return {opacity: reduced ? opacity : withTiming(opacity, {duration: ds.motion.change, easing: easeOut})};
  });
  return (
    <View>
      <CardTap label={`${card.name}, ${card.set}, ${card.number}`} onPress={() => router.push({pathname: '/card/[id]', params: {id: card.id}})}>
        <Animated.View style={[styles.tap, presence]}>
          <View style={styles.cardEdge}><CardArtwork card={card} fullResolution previewThumbnail style={styles.card} /></View>
          <View style={styles.caption}>
            <Text numberOfLines={1} style={type.row}>{card.name}</Text>
            <Text numberOfLines={1} style={type.meta}>{card.set} · {card.number}</Text>
          </View>
        </Animated.View>
      </CardTap>
      {/* On Android, card taps reach through a view without a background, so the heart needs a solid one. */}
      <WishlistButton id={card.id} label={card.name} iconSize={19} order={order} style={styles.heart} />
    </View>
  );
}

const styles = StyleSheet.create({
  list: {flex: 1, alignSelf: 'center', width: '100%', maxWidth: 600, backgroundColor: colors.background},
  content: {paddingHorizontal: gutter, paddingTop: ds.space.md},
  header: {marginBottom: ds.space.xl},
  row: {gap: columnGap, marginBottom: ds.space.xxl},
  tap: {gap: ds.space.sm},
  cardEdge: {borderRadius: ds.radius.art, boxShadow: shadows.card},
  card: {width: '100%', borderRadius: ds.radius.art},
  caption: {minHeight: 38, paddingRight: ds.space.huge, gap: ds.space.hair},
  heart: {position: 'absolute', right: 0, bottom: 0, alignItems: 'flex-end', borderRadius: 0, backgroundColor: colors.background},
  empty: {alignItems: 'center', gap: ds.space.md, paddingTop: 96},
  emptyAction: {marginTop: ds.space.md, paddingHorizontal: ds.space.xxl},
});

import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useIsFocused, usePathname } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ComponentProps, type ComponentRef, type Dispatch, type ReactNode, type RefObject, type SetStateAction } from 'react';
import { BackHandler, Dimensions, Keyboard, Platform, StyleSheet, Text, useWindowDimensions, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { Extrapolation, FadeIn, FadeOut, interpolate, interpolateColor, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullWindowOverlay } from 'react-native-screens';
import { scheduleOnRN } from 'react-native-worklets';

import { easeOut, Touch } from '@/components/collector-motion';
import { PeekBackdropSource } from '@/components/collector-peek';
import { Icon, IconButton, Pill, SearchField, Sheet } from '@/components/collector-ui';
import { ActiveTabProvider } from '@/components/tab-entrance';
import { colors, ds, shadows } from '@/design';
import { dockSelected, MoreMenu } from '@/features/more/MoreMenu';
import { dockLinks as links, isMorePath, menuDestinations, MoreIcon } from '@/features/more/shared';
import { collectionActionFill, collectionActionHeight, dockBlurs, ownedGlass, OwnedButton, ownedRim, useCollectionActionProgress } from './owned-button';
import { WishlistButton } from './wishlist';

const MoreContext = createContext<() => void>(() => {});
const DockClearanceContext = createContext(0);
type DockTab = (typeof links)[number]['path'];
const DockScrollContext = createContext<((path: string, reset: () => void) => () => void) | null>(null);

type CardDockActions = {
  /** The card's page, Android has to be told what to blur under the button. */
  blurTarget: RefObject<ComponentRef<typeof View> | null>;
  inspectionProgress: SharedValue<number>;
  interactive: boolean;
  covered: boolean;
  ownershipKnown: boolean;
  quantity: number;
  celebration: number;
  disabled: boolean;
  cardId: string;
  cardName: string;
  onCopies: () => void;
  onAdd: () => void;
};

type RegisteredCardDock = CardDockActions & {owner: string};
const CardDockContext = createContext<Dispatch<SetStateAction<RegisteredCardDock | undefined>> | null>(null);
const dockHeight = collectionActionHeight;
const heartSize = dockHeight;
const dockGap = 10;
const dockInset = 4;
const dockGuard = 8;
// Sits clear of the edge. A classic three-button bar already lifts it a lot by itself.
const dockBottom = (inset: number) => Math.max(inset + (inset > 40 ? 14 : 22), 34);
const dockSide = (width: number) => width < 350 ? 14 : 20;
export const dockClearanceFor = (inset: number) => dockBottom(inset) + dockHeight + 16;
const plusWidth = 84;
const dockShadow = shadows.dock;
// The leading edge of the selection runs ahead and the other one catches up.
const leadMotion = {duration: ds.motion.change, easing: easeOut};
const trailMotion = {duration: 330, easing: easeOut};
const iconMotion = {duration: ds.motion.change, easing: easeOut};
const subscribeToHydration = () => () => {};
const clientViewportReady = () => true;
const serverViewportReady = () => false;

export function useMoreMenu() {
  return useContext(MoreContext);
}

export function useDockClearance() {
  return useContext(DockClearanceContext);
}

/** Runs when the page is opened from the navbar or from the More menu. */
export function useDockScrollReset(path: string, reset: () => void) {
  const subscribe = useContext(DockScrollContext);
  useLayoutEffect(() => subscribe?.(path, reset), [path, reset, subscribe]);
}

export function CardDockBinding({focused, blurTarget, inspectionProgress, interactive, covered, ownershipKnown, quantity, celebration, disabled, cardId, cardName, onCopies, onAdd}: CardDockActions & {focused: boolean}) {
  const setCard = useContext(CardDockContext);
  const owner = useId();

  useLayoutEffect(() => {
    if (focused) setCard?.({owner, blurTarget, inspectionProgress, interactive, covered, ownershipKnown, quantity, celebration, disabled, cardId, cardName, onCopies, onAdd});
  }, [setCard, focused, owner, blurTarget, inspectionProgress, interactive, covered, ownershipKnown, quantity, celebration, disabled, cardId, cardName, onCopies, onAdd]);

  useLayoutEffect(() => () => {
    setCard?.((current) => current?.owner === owner ? undefined : current);
  }, [setCard, owner]);

  return null;
}

// Follows the destination, not the moving selection, so the icons it passes on the way stay as they are.
function useTabFade(index: number, active: SharedValue<number>) {
  const outline = useAnimatedStyle(() => ({opacity: withTiming(active.get() === index ? 0 : 1, iconMotion)}));
  const filled = useAnimatedStyle(() => ({opacity: withTiming(active.get() === index ? 1 : 0, iconMotion)}));
  return {outline, filled};
}

function TabIcon({name, index, active}: {name: string; index: number; active: SharedValue<number>}) {
  const {outline, filled} = useTabFade(index, active);
  return (
    <View style={styles.tabIcon}>
      <Animated.View style={outline}><Icon name={name} size={ds.icon.xxl} color={colors.soft} /></Animated.View>
      <Animated.View style={[styles.glyph, filled]}><Icon name={`${name}-active`} size={ds.icon.xxl} color={colors.background} /></Animated.View>
    </View>
  );
}

function MoreTabIcon({icon, active, menuProgress}: {
  icon: ComponentProps<typeof MoreIcon>['name'] | null;
  active: SharedValue<number>; menuProgress: SharedValue<number>;
}) {
  const reduced = useReducedMotion();
  const {outline, filled} = useTabFade(links.length, active);
  const glyph = useAnimatedStyle(() => ({
    opacity: 1 - menuProgress.get(),
    transform: [{scale: reduced ? 1 : 1 - 0.3 * menuProgress.get()}],
  }));
  const close = useAnimatedStyle(() => ({
    opacity: menuProgress.get(),
    transform: [{scale: reduced ? 1 : 0.7 + 0.3 * menuProgress.get()}, {rotate: reduced ? '0deg' : `${-45 * (1 - menuProgress.get())}deg`}],
  }));
  const draw = (color: string) => icon ? <MoreIcon name={icon} size={ds.icon.xxl} color={color} /> : <Icon name="more-tab" size={ds.icon.xxl} color={color} />;
  return (
    <View style={styles.tabIcon}>
      <Animated.View style={[styles.glyph, glyph]}>
        <Animated.View key={icon ?? 'more-tab'} entering={FadeIn.duration(150).easing(easeOut)}
          exiting={FadeOut.duration(115).easing(easeOut)} style={styles.glyph}>
          <Animated.View style={[styles.glyph, outline]}>{draw(colors.soft)}</Animated.View>
          <Animated.View style={[styles.glyph, filled]}>{draw(colors.background)}</Animated.View>
        </Animated.View>
      </Animated.View>
      <Animated.View style={[styles.glyph, close]}><Icon name="close" size={ds.icon.xxl} color={colors.background} /></Animated.View>
    </View>
  );
}

function DockTabs({pathname, width, onMore, onTab, onSearch, moreOpen, menuProgress}: {
  pathname: string; width: number; onMore: () => void; onTab: (path: DockTab) => void; onSearch: () => void;
  moreOpen: boolean; menuProgress: SharedValue<number>;
}) {
  const destination = menuDestinations.find(({path}) => path === pathname);
  const profile = pathname === '/more/profile';
  const reducedMotion = useReducedMotion();
  const selected = isMorePath(pathname) ? links.length : Math.max(0, links.findIndex(({path}) => path === pathname));
  // An open More menu takes the highlight, the page below it keeps its place for when it closes.
  const highlighted = moreOpen ? links.length : selected;
  const leftEdge = useSharedValue(highlighted);
  const rightEdge = useSharedValue(highlighted);
  const active = useSharedValue(highlighted);
  const target = useRef(highlighted);
  const slot = Math.max(0, (width - dockInset * 2 - plusWidth) / (links.length + 1));

  const moveSelection = useCallback((index: number) => {
    if (target.current === index) return;
    const forward = index > target.current;
    target.current = index;
    active.set(index);
    leftEdge.set(reducedMotion ? index : withTiming(index, forward ? trailMotion : leadMotion));
    rightEdge.set(reducedMotion ? index : withTiming(index, forward ? leadMotion : trailMotion));
  }, [active, leftEdge, reducedMotion, rightEdge]);

  useLayoutEffect(() => { moveSelection(highlighted); }, [highlighted, moveSelection]);

  const indicator = useAnimatedStyle(() => {
    // Collection is 1 and Sets is 2, the plus takes its own room between them.
    const offset = (position: number) => position * slot + plusWidth * Math.max(0, Math.min(1, position - 1));
    const left = offset(leftEdge.get());
    return {width: offset(rightEdge.get()) + slot - left, transform: [{translateX: left}]};
  });

  const tabs = links.map(({path, name, icon}, index) => (
    <Touch key={path} accessibilityRole="tab" accessibilityLabel={name} accessibilityState={{selected: selected === index}}
      onPress={() => {
        moveSelection(index);
        onTab(path);
      }} style={styles.tab}>
      <TabIcon name={icon} index={index} active={active} />
    </Touch>
  ));

  return (
    <View accessibilityRole="tablist" style={styles.track}>
      {slot > 0 && <Animated.View pointerEvents="none" style={[styles.selection, indicator]} />}
      {tabs.slice(0, 2)}
      <Touch accessibilityRole="button" accessibilityLabel="Find or add a card" onPress={onSearch} style={styles.plus}>
        <View style={styles.plusPill}>
          <View style={styles.plusCircle}><Icon name="plus" size={ds.icon.sm} color={colors.background} /></View>
        </View>
      </Touch>
      {tabs.slice(2)}
      <Touch accessibilityRole="button"
        accessibilityLabel={moreOpen ? 'Close More menu' : destination ? `${destination.label}, open More menu` : profile ? 'Profile, open More menu' : 'More'}
        accessibilityState={{expanded: moreOpen, selected: selected === links.length}} onPress={onMore} style={styles.tab}>
        <MoreTabIcon icon={destination?.icon ?? (profile ? 'profile' : null)} active={active} menuProgress={menuProgress} />
      </Touch>
    </View>
  );
}

function Dock({tabPath, tabActive, cardActive, fromTab, card, moreOpen, onMore, onTab, onSearch, bottom, side, menuProgress}: {
  tabPath: string; tabActive: boolean; cardActive: boolean; fromTab: boolean; card?: RegisteredCardDock;
  moreOpen: boolean; onMore: () => void; onTab: (path: DockTab) => void; onSearch: () => void;
  bottom: number; side: number; menuProgress: SharedValue<number>;
}) {
  const idle = useSharedValue(0);
  const [width, setWidth] = useState(0);
  // Runs from the tabs (0) to the card's action (1), on its own clock.
  const progress = useSharedValue(cardActive ? 1 : 0);
  const inspection = (cardActive && card?.inspectionProgress) || idle;
  const reduced = useReducedMotion();
  const collectionReady = cardActive && !!card?.ownershipKnown;
  const ownership = useCollectionActionProgress((card?.quantity ?? 0) > 0, collectionReady ? card?.owner : undefined);
  const cardInteractive = cardActive && collectionReady && card?.interactive && !card.covered;
  const covered = cardActive && !!card?.covered;
  // Also holds while a card is still opening and its action cannot be pressed yet.
  const guarded = tabActive || (cardActive && !covered && card?.interactive !== false);
  // A card opened from search has no tabs to grow out of.
  const cardOnly = cardActive && !fromTab;
  const showTabDock = tabActive || (cardActive && fromTab);
  const tabPresence = useSharedValue(showTabDock ? 1 : 0);
  const [dockSettled, setDockSettled] = useState(showTabDock);
  const tabsInteractive = tabActive && dockSettled;
  useLayoutEffect(() => {
    tabPresence.set(withTiming(showTabDock ? 1 : 0, {duration: reduced ? 95 : showTabDock ? 250 : 215, easing: easeOut}));
  }, [reduced, showTabDock, tabPresence]);
  useLayoutEffect(() => {
    progress.set(withTiming(cardActive ? 1 : 0, {duration: reduced ? 110 : 260, easing: easeOut}));
  }, [cardActive, progress, reduced]);
  useAnimatedReaction(() => tabPresence.get() >= 0.995, (settled, previous) => {
    if (settled !== previous) scheduleOnRN(setDockSettled, settled);
  });
  const navOpacity = useDerivedValue(() => cardOnly ? 0 : interpolate(progress.get(), [0.06, 0.52], [1, 0], Extrapolation.CLAMP));
  const actionOpacity = useDerivedValue(() => cardActive ? interpolate(progress.get(), [0.34, 0.9], [0, 1], Extrapolation.CLAMP) : 0);
  const frame = useAnimatedStyle(() => {
    const current = inspection.get();
    const departure = interpolate(current, [0, 0.88], [0, 1], Extrapolation.CLAMP);
    const travel = dockHeight + bottom + 12;
    const tabVisibility = cardOnly ? 1 : tabPresence.get();
    const base = covered ? 0 : cardOnly ? progress.get() : tabVisibility;
    return {
      opacity: base * (1 - departure ** 1.15),
      transform: [{translateY: reduced ? 0 : Math.max(1 - tabVisibility, departure ** 1.65) * travel}],
    };
  });
  // The bar gives up its right end to the heart.
  const bar = useAnimatedStyle(() => {
    const shift = cardOnly ? 1 : reduced ? Math.round(progress.get()) : interpolate(progress.get(), [0, 0.8], [0, 1], Extrapolation.CLAMP);
    return {
      right: shift * (heartSize + dockGap),
    };
  });
  const barTint = useAnimatedStyle(() => {
    const tone = cardOnly ? 1 : interpolate(progress.get(), [0.18, 1], [0, 1], Extrapolation.CLAMP);
    return {
      backgroundColor: interpolateColor(tone, [0, 1], [colors.ink, collectionActionFill(ownership.get())]),
    };
  });
  // The only live blurs in the dock, under the button and the heart. They exist just while a card's button can be seen.
  const [glassShown, setGlassShown] = useState(false);
  useAnimatedReaction(() => progress.get() > 0 && inspection.get() < 0.9, (shown, previous) => {
    if (shown !== previous) scheduleOnRN(setGlassShown, shown);
  });
  const blur = glassShown && dockBlurs && card && !covered ? (
    <BlurView key={card.owner} pointerEvents="none" blurTarget={card.blurTarget} blurMethod="dimezisBlurViewSdk31Plus"
      intensity={40} blurReductionFactor={2.6} tint="light" style={StyleSheet.absoluteFill} />
  ) : null;
  const tabs = useAnimatedStyle(() => ({opacity: navOpacity.get()}));
  const collection = useAnimatedStyle(() => ({opacity: collectionReady ? actionOpacity.get() : 0}));
  const heart = useAnimatedStyle(() => ({
    opacity: actionOpacity.get(),
    transform: [{scale: reduced ? 1 : 0.88 + 0.12 * progress.get()}],
  }));

  return (
    <>
      {/* Lies under the More menu's shade, so it dims together with the page. */}
      <Animated.View pointerEvents="none" style={[styles.fade, {height: bottom + dockHeight * 0.8}, frame]}>
        <LinearGradient colors={[colors.whiteClear, colors.glassDense]} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View pointerEvents={guarded ? 'box-none' : 'none'}
        onLayout={({nativeEvent}) => setWidth(nativeEvent.layout.width)}
        style={[styles.dock, {bottom, left: side, right: side}, frame]}>
        {/* On Android, card gestures reach through any view without a background, so the guard needs its own.
            It also catches near misses around the bar. With More open, those close the menu instead. */}
        {guarded && <View collapsable={false} importantForAccessibility="no" onStartShouldSetResponder={() => true}
          style={[styles.guard, !moreOpen && {top: -dockGuard, left: -side, right: -side, bottom: -bottom}]} />}
        <Animated.View pointerEvents={cardInteractive ? 'auto' : 'none'} accessibilityElementsHidden={!cardInteractive}
          importantForAccessibility={cardInteractive ? 'auto' : 'no-hide-descendants'} style={[styles.heart, heart]}>
          <View style={styles.barClip}>
            {blur}
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.heartGlass]} />
            {card && <WishlistButton id={card.cardId} label={card.cardName} style={styles.wishlistBubble} iconSize={22} />}
          </View>
        </Animated.View>
        <Animated.View pointerEvents="box-none" style={[styles.bar, bar]}>
          <View pointerEvents="box-none" style={styles.barClip}>
            {/* Add a copy is solid, there is nothing to blur under it. */}
            {card && card.quantity > 0 && blur}
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, barTint]} />
            {/* Both layers keep their final width, so nothing is laid out again while the bar resizes. */}
            <Animated.View pointerEvents={tabsInteractive ? 'auto' : 'none'} accessibilityElementsHidden={!tabsInteractive}
              importantForAccessibility={tabsInteractive ? 'auto' : 'no-hide-descendants'} style={[styles.layer, {width: width || '100%'}, tabs]}>
              <DockTabs pathname={tabPath} width={width} onMore={onMore} onTab={onTab} onSearch={onSearch} moreOpen={moreOpen} menuProgress={menuProgress} />
            </Animated.View>
            <Animated.View pointerEvents={cardInteractive ? 'auto' : 'none'} accessibilityElementsHidden={!cardInteractive}
              importantForAccessibility={cardInteractive ? 'auto' : 'no-hide-descendants'}
              style={[styles.layer, {width: Math.max(0, width - heartSize - dockGap)}, collection]}>
              {card && <OwnedButton height={dockHeight} ownership={ownership} quantity={card.quantity} celebration={card.celebration}
                disabled={card.disabled} onCopies={card.onCopies} onAdd={card.onAdd} />}
            </Animated.View>
          </View>
        </Animated.View>
      </Animated.View>
    </>
  );
}

function isDockTab(path: string) {
  return links.some((item) => item.path === path) || isMorePath(path);
}

function dockDestination(path: string) {
  if (path.startsWith('/expansion/')) return '/expansions';
  if (path.startsWith('/pokemon/')) return '/more/pokedex';
  if (path.startsWith('/artist/')) return '/more/artists';
  return isDockTab(path) ? path : undefined;
}

export function DockPreview() {
  const [path, setPath] = useState('/');
  const [panel, setPanel] = useState<'more' | 'search'>();
  const [query, setQuery] = useState('');
  const progress = useSharedValue(0);
  return (
    <>
      <View style={styles.dockPreview}>
        <Dock bottom={8} side={0} tabPath={path} tabActive cardActive={false} fromTab={false}
          moreOpen={false} menuProgress={progress} onTab={setPath} onMore={() => setPanel('more')} onSearch={() => setPanel('search')} />
      </View>
      <Sheet visible={panel === 'search'} onClose={() => setPanel(undefined)}>
        <SearchField value={query} onChangeText={setQuery} placeholder="Search cards" />
      </Sheet>
      <Sheet visible={panel === 'more'} onClose={() => setPanel(undefined)}>
        {menuDestinations.map(({key, path: target, label}) => (
          <Pill key={key} label={label} selected={path === target} onPress={() => {
            setPath(target);
            setPanel(undefined);
          }} />
        ))}
      </Sheet>
    </>
  );
}

export function CollectorDockHost({children}: {children: ReactNode}) {
  const insets = useSafeAreaInsets();
  const measured = useWindowDimensions();
  const viewportReady = useSyncExternalStore(subscribeToHydration, clientViewportReady, serverViewportReady);
  const width = viewportReady ? measured.width : 0;
  const height = viewportReady ? measured.height : 0;
  const viewportKey = `${width}/${Dimensions.get('screen').height}`;
  const bottom = dockBottom(insets.bottom);
  const side = dockSide(width);
  const menuBottom = bottom + dockHeight + dockGap;
  const pathname = usePathname();
  const activeDestination = dockDestination(pathname);
  const tabActive = activeDestination !== undefined;
  const cardActive = pathname.startsWith('/card/');
  const [openOnPath, setOpenOnPath] = useState<string | null>(null);
  const [route, setRoute] = useState({path: pathname, tab: activeDestination ?? '/', fromTab: false});
  if (route.path !== pathname) {
    setOpenOnPath(null);
    // The page of a set, a Pokémon or an artist keeps the highlight where it was opened from.
    setRoute({path: pathname, tab: isDockTab(pathname) ? pathname : route.tab,
      fromTab: cardActive && dockDestination(route.path) !== undefined});
  }
  const [card, setCard] = useState<RegisteredCardDock>();
  const moreOpen = tabActive && openOnPath === pathname;
  const menuProgress = useSharedValue(0);
  const reducedMotion = useReducedMotion();
  const [uncovered, setUncovered] = useState<{key: string; height: number}>();
  const viewportHeight = uncovered?.key === viewportKey ? uncovered.height : height;
  const scrollResets = useRef(new Map<string, Set<() => void>>());

  const subscribe = useCallback((path: string, reset: () => void) => {
    const group = scrollResets.current.get(path) ?? new Set<() => void>();
    group.add(reset);
    scrollResets.current.set(path, group);
    return () => { group.delete(reset); };
  }, []);

  const resetScroll = useCallback((path: string) => scrollResets.current.get(path)?.forEach((reset) => reset()), []);

  const openTab = useCallback((path: DockTab) => {
    Keyboard.dismiss();
    resetScroll(path);
    // A new path closes the menu by itself, so the highlight goes straight to the new tab.
    if (path === pathname) setOpenOnPath(null);
    else router.navigate(path);
  }, [pathname, resetScroll]);

  const openSearch = useCallback(() => {
    setOpenOnPath(null);
    router.push('/search');
  }, []);

  const openMore = useCallback(() => {
    Keyboard.dismiss();
    setOpenOnPath(pathname);
  }, [pathname]);

  useLayoutEffect(() => {
    menuProgress.set(withTiming(moreOpen ? 1 : 0, {duration: reducedMotion ? 125 : moreOpen ? 235 : 180, easing: easeOut}));
  }, [menuProgress, moreOpen, reducedMotion]);

  useEffect(() => {
    if (!moreOpen) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpenOnPath(null);
      return true;
    });
    return () => subscription.remove();
  }, [moreOpen]);

  const chrome = (
    <View pointerEvents="box-none" style={[styles.chrome, {height: viewportHeight}]}>
      <Dock bottom={bottom} side={side} tabPath={route.tab} tabActive={tabActive} cardActive={cardActive} fromTab={route.fromTab}
        card={card}
        moreOpen={moreOpen} menuProgress={menuProgress} onTab={openTab} onSearch={openSearch} onMore={moreOpen ? () => setOpenOnPath(null) : openMore} />
      <MoreMenu open={moreOpen} pathname={pathname} activePath={route.tab} onOpen={resetScroll} progress={menuProgress} onClose={() => setOpenOnPath(null)} left={side}
        right={side} bottom={menuBottom}
        availableHeight={viewportHeight - menuBottom - Math.max(insets.top, 36) - 12} />
    </View>
  );

  return (
    <MoreContext.Provider value={openMore}>
      <CardDockContext.Provider value={setCard}>
        <View style={styles.host} onLayout={({nativeEvent}) => {
          const nextHeight = nativeEvent.layout.height;
          setUncovered((current) => current?.key === viewportKey && nextHeight <= current.height ? current : {key: viewportKey, height: nextHeight});
        }}>
          <DockClearanceContext.Provider value={dockClearanceFor(insets.bottom)}>
            <DockScrollContext.Provider value={subscribe}>
              {children}
            </DockScrollContext.Provider>
          </DockClearanceContext.Provider>
          {/* Keep the dock above the native stack and outside the captured backdrop. */}
          {Platform.OS === 'ios' ? <FullWindowOverlay>{chrome}</FullWindowOverlay> : chrome}
        </View>
      </CardDockContext.Provider>
    </MoreContext.Provider>
  );
}

export function TabsLayout() {
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const pathname = usePathname();
  // A card or a set opened above the tabs leaves the tab below it as it is.
  const [tab, setTab] = useState(pathname);
  if (tab !== pathname && isDockTab(pathname)) setTab(pathname);
  return (
    <PeekBackdropSource>
      <ActiveTabProvider value={tab}>
        <View pointerEvents={focused ? 'auto' : 'none'} style={styles.root}>
          <Tabs backBehavior="history" detachInactiveScreens={false} tabBar={() => null}
            screenOptions={{headerShown: false, lazy: false, animation: 'none', sceneStyle: {backgroundColor: colors.canvas, paddingTop: Math.max(insets.top, 36)}}}>
            <Tabs.Screen name="index" options={{sceneStyle: styles.edgeScene}} />
            <Tabs.Screen name="collection" />
            <Tabs.Screen name="tracking" />
            <Tabs.Screen name="expansions" />
            <Tabs.Screen name="more/[page]" />
          </Tabs>
        </View>
      </ActiveTabProvider>
    </PeekBackdropSource>
  );
}

export function CollectorTitle({children, style = styles.pageTitle, containerStyle}: {
  children: string; style?: StyleProp<TextStyle>; containerStyle?: StyleProp<ViewStyle>;
}) {
  return <View style={containerStyle}><Text accessibilityRole="header" style={style}>{children}</Text></View>;
}

export function CollectorHeader({ title }: { title: string }) {
  const openMore = useMoreMenu();
  return (
    <View style={styles.header}>
      <CollectorTitle>{title}</CollectorTitle>
      <View style={styles.headerActions}>
        <IconButton name="more" label="More" onPress={openMore} style={styles.headerIcon} />
      </View>
    </View>
  );
}

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/collection');
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas, overflow: 'hidden' },
  edgeScene: {backgroundColor: colors.canvas},
  host: {flex: 1, overflow: 'hidden'},
  chrome: {position: 'absolute', top: 0, left: 0, right: 0, zIndex: 50},
  dock: {position: 'absolute', height: dockHeight, zIndex: 30},
  dockPreview: {height: dockHeight + 16, width: '100%', maxWidth: 350},
  bar: {position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: dockHeight / 2, boxShadow: dockShadow},
  barClip: {flex: 1, overflow: 'hidden', borderRadius: dockHeight / 2},
  layer: {position: 'absolute', top: 0, bottom: 0, left: 0},
  track: {flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: dockInset},
  selection: {
    position: 'absolute', top: dockInset, bottom: dockInset, left: dockInset,
    borderRadius: dockHeight / 2 - dockInset, backgroundColor: dockSelected,
  },
  tab: {flex: 1, minWidth: 0, height: dockHeight, alignItems: 'center', justifyContent: 'center'},
  tabIcon: {width: 24, height: 24},
  plus: {width: plusWidth, height: dockHeight, alignItems: 'center', justifyContent: 'center'},
  plusPill: {
    width: plusWidth - 14, height: dockHeight - dockInset * 2, borderRadius: dockHeight / 2 - dockInset, backgroundColor: colors.background,
    alignItems: 'center', justifyContent: 'center',
  },
  plusCircle: {width: 28, height: 28, borderRadius: ds.radius.full, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center'},
  fade: {position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 20},
  guard: {...StyleSheet.absoluteFill, backgroundColor: colors.touchable},
  glyph: {...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center'},
  heart: {
    position: 'absolute', top: 0, right: 0, width: heartSize, height: heartSize, borderRadius: heartSize / 2,
    boxShadow: dockShadow,
  },
  heartGlass: {borderRadius: heartSize / 2, borderWidth: 1, borderColor: ownedRim, backgroundColor: ownedGlass},
  wishlistBubble: {width: '100%', height: '100%', borderRadius: heartSize / 2, backgroundColor: 'transparent'},
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: ds.size.button, marginVertical: ds.space.sm },
  pageTitle: {...ds.font.page, color: colors.ink},
  headerActions: {flexDirection: 'row', alignItems: 'center', marginRight: -11},
  headerIcon: {backgroundColor: 'transparent'},
});

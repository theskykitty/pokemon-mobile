import { BlurTargetView } from 'expo-blur';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useIsFocused, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, FlatList, StyleSheet, Text, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing, Extrapolation, interpolate, scrollTo, useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming,
  type AnimatedRef, type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { easeOut, Touch } from '@/components/collector-motion';
import { CardPeek } from '@/components/collector-peek';
import { CollapsingContent } from '@/components/collapsing-content';
import { ActionButton, IconButton } from '@/components/collector-ui';
import { StackPage, useKeptScroll, useKeptState, useReturning } from '@/components/page-stack';
import { MorphText } from '@/components/motion-text';
import { colors, ds, shadows, type } from '@/design';
import { getCardPokemon } from '@/features/collection/catalog-entities';
import { formatPrice, getCard, getSetCards, type Card } from '@/features/collection/data';
import { useOwnership } from '@/features/collection/ownership';

import { CardChart, CardPrice } from './card-chart';
import { CardFacts } from './card-facts';
import { CardMenu } from './card-menu';
import { CardRules } from './card-rules';
import { cardAspect, CardArtwork, CardRow } from './cards';
import { glass, glassLine } from './detail-glass';
import { ArtworkEntrance, DetailPage, settledMs, usePresence } from './detail-motion';
import { EvolutionIsland } from './evolution';
import { CardInspector, type ArtworkOrigin } from './inspector';
import { marketValue } from './market-data';
import { CardDockBinding, dockClearanceFor, goBack } from './navigation';
import { CollectionSection } from './ownership-controls';
import { CopyPanel } from './ownership-form';

type PanelTarget = {card: Card; start: 'copies' | 'form'};

function catalogNumber(card: Card) {
  return card.number.split('/').map((part) => part.padStart(3, '0')).join('/');
}

function Pager({index, total, onPage}: {index: number; total: number; onPage: (direction: -1 | 1) => void}) {
  return (
    <View style={styles.pager}>
      <IconButton name="back" label="Previous card" disabled={index === 0} onPress={() => onPage(-1)} style={styles.pageControl} iconSize={19} />
      <View accessible accessibilityLabel={`Card ${index + 1} of ${total}`} style={styles.position}>
        <Text style={styles.positionText}>{index + 1} / {total}</Text>
      </View>
      <IconButton name="chevron-right" label="Next card" disabled={index === total - 1} onPress={() => onPage(1)} style={styles.pageControl} iconSize={19} />
    </View>
  );
}

export function CardDetailScreen() {
  return <StackPage><CardRoute /></StackPage>;
}

function CardRoute() {
  const {id, add, set} = useLocalSearchParams<{id: string; add?: string; set?: string}>();
  const card = getCard(id);
  if (!card) {
    return <CardPeek onClose={goBack} fullWidth inheritsBackdrop>
      {(close) => <View style={styles.missing}>
        <View style={styles.section}>
          <Text style={type.title}>Card unavailable</Text>
          <ActionButton label="Go back" onPress={close} />
        </View>
      </View>}
    </CardPeek>;
  }
  return <CardDetails key={id} initialCard={card} sequence={set === card.setId ? getSetCards(set) : []}
    startAdding={add === '1'} />;
}

/** A breath of the card's own colors behind the whole page. Blurred tiny and scaled up, so it stays cheap.
 * It calms down on the way to the chart and the text, where it would only compete with them. */
function CardWash({card, width, height, progress, offset}: {
  card: Card; width: number; height: number; progress: SharedValue<number>; offset: SharedValue<number>;
}) {
  const scale = width / washWidth;
  const arrival = useAnimatedStyle(() => ({opacity: progress.get()}));
  const calm = useAnimatedStyle(() => ({
    opacity: interpolate(offset.get(), [0, height * 0.5], [washOpacity, washOpacity * 0.35], Extrapolation.CLAMP),
  }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.wash, arrival]}>
      {card.image && <Animated.View style={[StyleSheet.absoluteFill, calm]}>
        <Image source={card.image} contentFit="fill" blurRadius={7} cachePolicy="memory-disk" priority="low" transition={220}
          style={[styles.washImage, {height: height / scale * 1.3, transform: [{scale: scale * 1.1}]}]} />
      </Animated.View>}
      <LinearGradient colors={[colors.whiteClear, colors.glassStrong]} locations={[0.25, 0.85]} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

/** The scrolling page. Pulled down from its very top, it gives a little under the finger and closes on release. */
function PullToClose({scroll, offset, pull, leaving, onClose, contentStyle, children}: {
  scroll: AnimatedRef<Animated.ScrollView>; offset: SharedValue<number>; pull: SharedValue<number>; leaving: SharedValue<boolean>;
  onClose: () => void; contentStyle: ViewStyle; children: ReactNode;
}) {
  const {save, restore, stop} = useKeptScroll(useCallback((y: number) => scroll.current?.scrollTo({y, animated: false}), [scroll]));
  // Remembered when leaving for another page, a covered page may no longer know where it was.
  useFocusEffect(useCallback(() => () => save(offset.get()), [offset, save]));
  const onScroll = useAnimatedScrollHandler(({contentOffset}) => { offset.set(contentOffset.y); });

  const gesture = useMemo(() => {
    const drag = Gesture.Pan().maxPointers(1).activeOffsetY(10).failOffsetY(-6).failOffsetX([-14, 14])
      .onTouchesDown((_event, manager) => { if (offset.get() > 1 || leaving.get()) manager.fail(); })
      .onUpdate(({translationY}) => {
        // Follows at a fraction of the finger, so it reads as resistance and not as a sliding drawer.
        if (!leaving.get()) pull.set(Math.max(0, translationY - 10) * pullResistance);
      })
      .onFinalize(({velocityY}, success) => {
        const pulled = pull.get() / pullResistance;
        if (pulled === 0 || leaving.get()) return;
        if (success && velocityY >= -200 && (pulled >= 110 || (pulled >= 24 && velocityY >= 700))) scheduleOnRN(onClose);
        else pull.set(withTiming(0, {duration: ds.motion.change, easing: easeOut}));
      });
    return Gesture.Simultaneous(drag, Gesture.Native());
  }, [leaving, offset, onClose, pull]);

  // Moving back up returns the page first, it must not scroll at the same time.
  useAnimatedReaction(() => pull.get() > 0 ? offset.get() : 0, (scrolled) => {
    if (scrolled > 0) scrollTo(scroll, 0, 0, false);
  });

  return (
    <GestureDetector gesture={gesture}>
      <Animated.ScrollView ref={scroll} onScroll={onScroll} onContentSizeChange={restore} onScrollBeginDrag={stop} scrollEventThrottle={16} bounces={false} overScrollMode="never"
        contentInsetAdjustmentBehavior="never" showsVerticalScrollIndicator={false} directionalLockEnabled contentContainerStyle={contentStyle}>
        {children}
      </Animated.ScrollView>
    </GestureDetector>
  );
}

function CardDetails({initialCard, sequence, startAdding}: {
  initialCard: Card; sequence: readonly Card[]; startAdding: boolean;
}) {
  const pages = useMemo(() => sequence.length ? sequence : [initialCard], [initialCard, sequence]);
  const startIndex = Math.max(0, pages.findIndex((item) => item.id === initialCard.id));
  const returning = useReturning();
  const [index, setIndex] = useKeptState('index', startIndex);
  const indexRef = useRef(index);
  const userScroll = useRef(false);
  const pager = useRef<FlatList<Card>>(null);
  const scroll = useAnimatedRef<Animated.ScrollView>();
  const viewportRef = useRef<ComponentRef<typeof View>>(null);
  const pageRef = useRef<ComponentRef<typeof View>>(null);
  const artworkRef = useRef<ComponentRef<typeof View>>(null);
  const opening = useRef(false);
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const dockClearance = dockClearanceFor(insets.bottom);
  const {width, height: windowHeight} = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const panelWidth = measuredWidth || width;
  const pagerWidth = useRef(panelWidth);
  const gutter = Math.max(pageGutter, (panelWidth - 460) / 2);
  const contentTop = Math.max(insets.top + 10, 20);
  const stageWidth = panelWidth - 2 * gutter;
  // The card gives way so that its name, number and price are always visible above the dock.
  const stageRoom = windowHeight - contentTop - controlsHeight - dockClearance - essentialsHeight;
  const stagePadding = Math.max(12, Math.min(24, (stageRoom - smallestCard / cardAspect) / 2));
  const heroWidth = Math.max(smallestCard, Math.min(300, stageWidth * 0.78, (stageRoom - stagePadding * 2) * cardAspect));
  const stageHeight = heroWidth / cardAspect + stagePadding * 2;
  const reducedMotion = useReducedMotion();
  const {entries, loaded, error, retry} = useOwnership();
  const [copyPanel, setCopyPanel] = useState<PanelTarget | null>(null);
  const [copiesOpen, setCopiesOpen] = useState(false);
  const added = useRef<{count: number; first: boolean}>(undefined);
  const handledAddRoute = useRef(returning);
  const [celebration, setCelebration] = useState(0);
  const [detailsReady, setDetailsReady] = useState(returning);
  const [preview, setPreview] = useState<{origin?: ArtworkOrigin} | null>(null);
  const previewProgress = useSharedValue(0);
  const {presence, backdrop, leaving, leave} = usePresence(goBack);
  const pull = useSharedValue(0);
  const offset = useSharedValue(0);
  const [menuTop, setMenuTop] = useState<number>();
  const menuOpen = menuTop !== undefined;
  const clearMenu = useCallback(() => setMenuTop(undefined), []);
  // Back, the close button and pulling down all leave through the same motion, which then goes back itself.
  const navigation = useNavigation();
  const leaveFirst = useCallback(() => {
    const state = navigation.getState();
    // Search has no dock to turn back into, so the button slides away while the card is still here.
    if (!leaving.get() && state?.routes[state.index - 1]?.name === 'search') {
      previewProgress.set(withTiming(1, {duration: dockLeaveMs, easing: Easing.inOut(Easing.quad)}));
    }
    leave();
    return false;
  }, [leave, leaving, navigation, previewProgress]);
  const card = pages[index] ?? initialCard;
  const copies = useMemo(() => entries.filter((entry) => entry.cardId === card.id), [card.id, entries]);
  const copyCount = copies.reduce((total, entry) => total + entry.quantity, 0);

  useLayoutEffect(() => {
    if (pagerWidth.current === panelWidth) return;
    pagerWidth.current = panelWidth;
    pager.current?.scrollToOffset({offset: indexRef.current * panelWidth, animated: false});
  }, [panelWidth]);

  useEffect(() => {
    const timer = setTimeout(() => setDetailsReady(true), settledMs);
    return () => clearTimeout(timer);
  }, []);

  function select(index: number) {
    if (index === indexRef.current) return;
    indexRef.current = index;
    setCelebration(0);
    setIndex(index);
  }

  function turnPage(direction: -1 | 1) {
    const next = indexRef.current + direction;
    if (next < 0 || next >= pages.length) return;
    userScroll.current = false;
    select(next);
    pager.current?.scrollToOffset({offset: next * panelWidth, animated: !reducedMotion});
  }

  function settlePage({nativeEvent}: NativeSyntheticEvent<NativeScrollEvent>, ended: boolean) {
    if (!userScroll.current) return;
    const page = nativeEvent.contentOffset.x / panelWidth;
    const nearest = Math.max(0, Math.min(pages.length - 1, Math.round(page)));
    if (!ended && (Math.abs(page - nearest) > 0.04 || Math.abs(nativeEvent.velocity?.x ?? 0) > 0.05)) return;
    if (ended) userScroll.current = false;
    select(nearest);
  }

  const openPanel = useCallback((target: Card, start: PanelTarget['start']) => {
    setCopyPanel({card: target, start});
    setCopiesOpen(true);
  }, []);

  useEffect(() => {
    if (!startAdding || !loaded || error || handledAddRoute.current) return;
    handledAddRoute.current = true;
    openPanel(initialCard, 'form');
  }, [error, initialCard, loaded, openPanel, startAdding]);

  const onCopies = useCallback(() => openPanel(card, 'copies'), [openPanel, card]);
  const onAdd = useCallback(() => openPanel(card, 'form'), [openPanel, card]);

  const closeCopies = useCallback(() => setCopiesOpen(false), []);
  const clearCopies = useCallback(() => {
    setCopyPanel(null);
    if (!added.current) return;
    const {count, first} = added.current;
    added.current = undefined;
    // The button celebrates once the panel no longer covers it. Screen readers hear about every copy.
    if (first) setCelebration((value) => value + 1);
    AccessibilityInfo.announceForAccessibility(count > 1 ? `${count} copies added` : 'Copy added');
  }, []);

  const dismissPreview = useCallback(() => {
    opening.current = false;
    setPreview(null);
  }, []);

  function openInspector() {
    if (opening.current) return;
    opening.current = true;
    const viewport = viewportRef.current;
    const artwork = artworkRef.current;
    if (!viewport || !artwork) {
      setPreview({});
      return;
    }
    viewport.measureInWindow((left, top, viewportWidth, viewportHeight) => {
      artwork.measureInWindow((x, y, width, height) => {
        const center = y - top + height / 2;
        if (width <= 0 || height <= 0 || viewportWidth <= 0 || center < 0 || center > viewportHeight) {
          setPreview({});
          return;
        }
        const artworkHeight = height * heroWidth / width;
        setPreview({origin: {
          x: x - left + (width - heroWidth) / 2,
          y: center - artworkHeight / 2,
          width: heroWidth,
          height: artworkHeight,
          viewportWidth,
          viewportHeight,
        }});
      });
    });
  }

  const hasArtworkOrigin = preview?.origin !== undefined;
  const sourceArtwork = useAnimatedStyle(() => ({
    opacity: hasArtworkOrigin && !reducedMotion ? Math.max(0, 1 - previewProgress.get() * 15) : 1,
  }));
  const sourceShadow = useAnimatedStyle(() => ({
    opacity: hasArtworkOrigin && !reducedMotion ? 1 - previewProgress.get() : 1,
  }));

  return (
    <View ref={viewportRef} collapsable={false} style={styles.viewport}>
      <BlurTargetView ref={pageRef} style={styles.viewport}>
      <CardWash card={card} width={panelWidth} height={windowHeight} progress={backdrop} offset={offset} />
      <CardPeek onClose={goBack} canClose={leaveFirst} fullWidth inheritsBackdrop inspecting={preview !== null}
        covered={copyPanel !== null}
        bottomActions={(interactive) => <CardDockBinding focused={focused} blurTarget={pageRef} inspectionProgress={previewProgress}
          interactive={interactive && !menuOpen} covered={copyPanel !== null}
          ownershipKnown={loaded || !!error}
          quantity={copyCount} celebration={celebration} disabled={!loaded || !!error}
          cardId={card.id} cardName={card.name} onCopies={onCopies} onAdd={onAdd} />}>
        {(close) => <DetailPage presence={presence} pull={pull} onAccessibilityEscape={close} onLayout={({nativeEvent}) => setMeasuredWidth(nativeEvent.layout.width)}
          accessibilityElementsHidden={preview !== null || menuOpen} importantForAccessibility={preview || menuOpen ? 'no-hide-descendants' : 'auto'}>
            <PullToClose scroll={scroll} offset={offset} pull={pull} leaving={leaving} onClose={close} contentStyle={{paddingTop: contentTop, paddingBottom: dockClearance + 8}}>
              <View style={[styles.controls, {marginHorizontal: gutter}]}>
                {pages.length > 1 && <Pager index={index} total={pages.length} onPage={turnPage} />}
                <IconButton name="close" label="Close card details" onPress={close} style={styles.close} />
                <IconButton name="more" label="More options" onPress={() => setMenuTop(contentTop + controlsHeight + 6 - offset.get())} style={styles.more} />
              </View>
              <View>
              <FlatList ref={pager} horizontal pagingEnabled bounces={false} overScrollMode="never" decelerationRate="fast"
                style={{height: stageHeight + shadowRoom, marginBottom: -shadowRoom}} scrollEnabled={pages.length > 1} disableIntervalMomentum
                showsHorizontalScrollIndicator={false} directionalLockEnabled
                data={pages} extraData={index} initialScrollIndex={index}
                getItemLayout={(_, itemIndex) => ({length: panelWidth, offset: itemIndex * panelWidth, index: itemIndex})}
                keyExtractor={(item) => item.id} initialNumToRender={2} maxToRenderPerBatch={3} windowSize={5}
                removeClippedSubviews={false} onScrollBeginDrag={() => { userScroll.current = true; }}
                onScrollEndDrag={(event) => settlePage(event, false)} onMomentumScrollEnd={(event) => settlePage(event, true)}
                renderItem={({item, index: itemIndex}) => {
                  const active = itemIndex === index;
                  const artwork = (
                    <View ref={active ? artworkRef : undefined} collapsable={false} style={{width: heroWidth, aspectRatio: cardAspect}}>
                      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.stageArt, active && sourceShadow]} />
                      <Animated.View style={[StyleSheet.absoluteFill, active && sourceArtwork]}>
                        <CardArtwork card={item} style={styles.heroImage} fullResolution={active && detailsReady}
                          priority={active ? 'high' : 'low'} previewThumbnail />
                      </Animated.View>
                    </View>
                  );
                  return (
                    <View style={{width: panelWidth, paddingHorizontal: gutter}} accessibilityElementsHidden={!active}
                      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}>
                      <Touch accessibilityRole="imagebutton" accessibilityLabel={`Inspect ${item.name}`} onPress={openInspector}
                        disabled={!active} style={[styles.stage, {height: stageHeight}]}>
                        <ArtworkEntrance presence={presence}>{artwork}</ArtworkEntrance>
                      </Touch>
                    </View>
                  );
                }} />
              </View>
              <View style={{marginHorizontal: gutter}}>
                <CardSummary card={card} chartActive={!preview} detailsReady={detailsReady} />
              </View>
              <View style={{marginHorizontal: gutter}}>
                <CollapsingContent key={card.id} visible={copies.length > 0 || !!error}>
                  <View style={styles.open}>
                    <CollectionSection card={card} copies={copies} error={error} onCopies={onCopies}
                      onRetry={() => { void retry(); }} />
                  </View>
                </CollapsingContent>
              </View>
              {detailsReady && <View style={{marginHorizontal: gutter}}>
                <CardReferences key={card.id} card={card} />
              </View>}
            </PullToClose>
        </DetailPage>}
      </CardPeek>
      </BlurTargetView>

      {menuOpen && <CardMenu card={card} blurTarget={pageRef} top={menuTop} right={gutter} onClosed={clearMenu} />}
      {copyPanel && <CopyPanel card={copyPanel.card} copies={copyPanel.card.id === card.id ? copies : entries.filter((entry) => entry.cardId === copyPanel.card.id)}
        start={copyPanel.start} visible={copiesOpen} onClose={closeCopies} onDismissed={clearCopies} onAdded={(_entry, count) => {
          added.current = {count, first: copyCount === 0 && copyPanel.card.id === card.id};
        }} />}
      {preview && <CardInspector card={card} origin={preview.origin} progress={previewProgress} onClosed={dismissPreview} />}
    </View>
  );
}

function CardSummary({card, chartActive, detailsReady}: {card: Card; chartActive: boolean; detailsReady: boolean}) {
  const position = useMemo(() => [{card, quantity: 1}], [card]);

  return (
    <>
      <View style={styles.identity}>
        <MorphText accessibilityRole="header" style={[type.title, styles.centered]} value={card.name} />
        <Text style={[type.secondary, styles.subtitle]}>{card.set} · {catalogNumber(card)}</Text>
        <CardPrice halere={marketValue(card)} />
      </View>
      <View style={styles.open}>
        <CardChart positions={position} active={chartActive} renderPlot={detailsReady} />
      </View>
    </>
  );
}

function CardReferences({card}: {card: Card}) {
  const related = (card.relatedCardIds ?? []).flatMap((id) => getCard(id) ?? []);
  const species = getCardPokemon(card);
  return (
    <>
      <View style={styles.open}><CardFacts card={card} /></View>
      {card.content && <View style={styles.block}><CardRules card={card} /></View>}
      {species.map((pokemon) => <View key={pokemon.id} style={styles.block}><EvolutionIsland pokemon={pokemon} /></View>)}
      {related.length > 0 && <View style={styles.block}>
        <Text accessibilityRole="header" style={type.section}>Other printings</Text>
        {related.map((print) => <CardRow key={print.id} card={print} amount={formatPrice(marketValue(print))}
          onPress={() => router.push({pathname: '/card/[id]', params: {id: print.id}})} />)}
      </View>}
    </>
  );
}

const pageGutter = ds.space.page;
// The pager clips its cards, so it reaches a little lower to leave their shadow whole.
const shadowRoom = 28;
const washWidth = 48;
const washOpacity = 0.36;
// Shorter than the page's own way out, so the button is gone before the dock changes.
const dockLeaveMs = 200;
const pullResistance = 0.35;
const controlsHeight = 44;
const smallestCard = 150;
// Name, set with number and price, and a little air above the dock.
const essentialsHeight = 128;

const styles = StyleSheet.create({
  viewport: {flex: 1},
  controls: {height: controlsHeight, alignItems: 'center'},
  close: {position: 'absolute', top: 0, left: 0, ...glass},
  more: {position: 'absolute', top: 0, right: 0, ...glass},
  pager: {flexDirection: 'row', alignItems: 'center', borderRadius: ds.radius.full, ...glass},
  pageControl: {backgroundColor: 'transparent'},
  position: {minWidth: 64, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center'},
  positionText: {...ds.font.metaStrong, color: colors.muted, fontVariant: ['tabular-nums']},
  stage: {width: '100%', alignItems: 'center', justifyContent: 'center'},
  wash: {overflow: 'hidden', backgroundColor: colors.background},
  washImage: {position: 'absolute', top: 0, left: '-5%', width: washWidth, transformOrigin: 'top left'},
  stageArt: {borderRadius: ds.radius.artHero, boxShadow: shadows.hero},
  heroImage: {width: '100%', borderRadius: ds.radius.artHero},
  block: {marginTop: ds.space.xxl, paddingTop: ds.space.xxl, borderTopWidth: 1, borderTopColor: glassLine},
  open: {marginTop: ds.space.xxxl},
  identity: {gap: ds.space.sm},
  centered: {textAlign: 'center'},
  subtitle: {textAlign: 'center', color: colors.muted},
  section: {gap: ds.space.md},
  missing: {flex: 1, justifyContent: 'center', paddingHorizontal: ds.space.xxl, backgroundColor: colors.background},
});

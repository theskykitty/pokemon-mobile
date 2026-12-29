import { useIsFocused } from 'expo-router';
import { useLayoutEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { easeOut } from '@/components/collector-motion';
import { Icon } from '@/components/collector-ui';
import { useKeptState } from '@/components/page-stack';
import { RollingNumber } from '@/components/motion-text';
import { RangePicker } from '@/components/range-picker';
import { colors, ds, glowFor, tintFor, toneFor } from '@/design';

import { defaultMarketRange, marketDate, marketDelta, marketHistory, marketPercentage, marketPrice, type MarketPosition, type MarketRange } from './market-data';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const morph = {duration: ds.motion.morph, easing: easeOut};
const plot = {height: 150, top: 20, bottom: 120, stroke: 2.25} as const;
const dotSize = 24;

/** Monotone cubic: smooth, yet it never overshoots the real values. */
function smoothPath(ys: readonly number[], width: number) {
  'worklet';
  const last = ys.length - 1;
  if (last < 1 || width <= 0) return 'M0 0';
  const step = width / last;
  const tangent = (index: number) => {
    if (index === 0) return ys[1] - ys[0];
    if (index === last) return ys[last] - ys[last - 1];
    const before = ys[index] - ys[index - 1];
    const after = ys[index + 1] - ys[index];
    return before * after <= 0 ? 0 : 2 * before * after / (before + after);
  };
  let path = `M0 ${ys[0].toFixed(2)}`;
  for (let index = 1; index <= last; index++) {
    const x = (index - 1) * step;
    path += `C${(x + step / 3).toFixed(2)} ${(ys[index - 1] + tangent(index - 1) / 3).toFixed(2)} ` +
      `${(x + step * 2 / 3).toFixed(2)} ${(ys[index] - tangent(index) / 3).toFixed(2)} ${(x + step).toFixed(2)} ${ys[index].toFixed(2)}`;
  }
  return path;
}

function blend(from: readonly number[], to: readonly number[], amount: number) {
  'worklet';
  return to.map((value, index) => {
    const start = from[index] ?? value;
    return start + (value - start) * amount;
  });
}

export function CardPrice({halere}: {halere: number}) {
  const [whole, fraction] = marketPrice(halere).split(',');
  const long = whole.length > 6;
  const big = [styles.big, long && styles.bigLong];
  const small = [styles.small, long && styles.smallLong];
  return (
    <View accessible accessibilityLabel={`${whole},${fraction} Kč`} style={styles.amount}>
      <RollingNumber value={whole} style={big} />
      <RollingNumber value={`,${fraction}`} style={small} />
      <Text style={[...small, styles.unit]}> Kč</Text>
    </View>
  );
}

export function CardChart({positions, active = true, renderPlot = true}: {
  positions: readonly MarketPosition[];
  active?: boolean; renderPlot?: boolean;
}) {
  const [range, setRange] = useKeptState<MarketRange>('range', defaultMarketRange);
  const [cursor, setCursor] = useState<number | null>(null);
  const [width, setWidth] = useState(0);
  const focused = useIsFocused();
  const reduced = useReducedMotion();

  const samples = useMemo(() => marketHistory(positions, range), [positions, range]);
  const last = samples.length - 1;
  const start = samples[0];
  const point = samples[Math.min(last, cursor ?? last)];
  const change = point.halere - start.halere;
  const percent = marketPercentage(change, start.halere);
  const total = samples[last].halere - start.halere;
  const line = glowFor(total);
  const tone = toneFor(change);

  const ys = useMemo(() => {
    const values = samples.map(({halere}) => halere);
    const high = Math.max(...values);
    const span = high - Math.min(...values);
    return values.map((value) => span ? plot.top + (high - value) / span * (plot.bottom - plot.top) : (plot.top + plot.bottom) / 2);
  }, [samples]);

  const from = useSharedValue<number[]>(ys);
  const to = useSharedValue<number[]>(ys);
  const mix = useSharedValue(1);
  const pick = useSharedValue(last);
  const held = useSharedValue(0);
  const reveal = useSharedValue(reduced ? 1 : 0);

  useLayoutEffect(() => {
    if (to.get() === ys) return;
    from.set(blend(from.get(), to.get(), mix.get()));
    to.set(ys);
    mix.set(reduced ? 1 : 0);
    if (!reduced) mix.set(withTiming(1, morph));
  }, [from, mix, reduced, to, ys]);

  const measured = width > 0;
  useLayoutEffect(() => {
    if (!active || !focused || !measured || !renderPlot) return;
    reveal.set(reduced ? 1 : 0);
    if (!reduced) reveal.set(withTiming(1, {duration: ds.motion.draw, easing: Easing.bezier(0.25, 0.6, 0.35, 1)}));
  }, [active, focused, measured, reduced, renderPlot, reveal]);

  const lineProps = useAnimatedProps(() => ({d: smoothPath(blend(from.get(), to.get(), mix.get()), width)}));
  const traceReveal = useAnimatedStyle(() => ({transform: [{translateX: width * (reveal.get() - 1)}]}));
  const tracePosition = useAnimatedStyle(() => ({transform: [{translateX: width * (1 - reveal.get())}]}));
  const dot = useAnimatedStyle(() => {
    const current = blend(from.get(), to.get(), mix.get());
    const place = Math.max(0, Math.min(current.length - 1, pick.get()));
    const left = Math.floor(place);
    const right = Math.min(current.length - 1, left + 1);
    const y = current[left] + (current[right] - current[left]) * (place - left);
    return {
      opacity: Math.max(0, Math.min(1, (reveal.get() - 0.86) / 0.14)),
      transform: [
        {translateX: place / Math.max(1, current.length - 1) * width - dotSize / 2},
        {translateY: y - dotSize / 2},
        {scale: 1 + 0.25 * held.get()},
      ],
    };
  });
  const guide = useAnimatedStyle(() => ({
    opacity: held.get() * 0.4,
    transform: [{translateX: pick.get() / Math.max(1, last) * width}],
  }));

  const scrub = useMemo(() => Gesture.Pan().activateAfterLongPress(170)
    .onStart(({x}) => {
      const next = Math.max(0, Math.min(last, Math.round(x / Math.max(1, width) * last)));
      held.set(withTiming(1, {duration: 130, easing: easeOut}));
      pick.set(next);
      scheduleOnRN(setCursor, next);
    })
    .onUpdate(({x}) => {
      const next = Math.max(0, Math.min(last, Math.round(x / Math.max(1, width) * last)));
      if (next === pick.get()) return;
      pick.set(next);
      scheduleOnRN(setCursor, next);
    })
    .onFinalize((_event, success) => {
      if (!success && held.get() === 0) return;
      held.set(withTiming(0, {duration: ds.motion.state, easing: easeOut}));
      pick.set(withTiming(last, {duration: ds.motion.resize, easing: easeOut}));
      scheduleOnRN(setCursor, null);
    }), [held, last, width, pick]);

  const pointerDate = marketDate(point.time, range);

  return (
    <View>
      <View style={styles.change}>
        <View style={[styles.delta, {backgroundColor: tintFor(change)}]}>
          {change !== 0 && <Icon name={change > 0 ? 'arrow-up-right' : 'arrow-down-right'} size={14} color={tone} />}
          <Text style={[styles.deltaText, {color: tone}]}>{marketDelta(change)}{percent ? ` · ${percent}` : ''}</Text>
        </View>
        {cursor !== null && <Text style={styles.context}>{marketPrice(point.halere)} Kč · {pointerDate}</Text>}
      </View>

      <GestureDetector gesture={scrub}>
        <View collapsable={false} style={styles.plot} onLayout={({nativeEvent}) => setWidth(nativeEvent.layout.width)}
          accessible accessibilityRole="adjustable" accessibilityLabel="Card price chart"
          accessibilityHint="Touch and hold, then drag to read a point on the chart"
          accessibilityValue={{text: `${marketPrice(point.halere)} Kč, ${pointerDate}`}}
          accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
          onAccessibilityAction={({nativeEvent}) => {
            const next = Math.max(0, Math.min(last, (cursor ?? last) + (nativeEvent.actionName === 'increment' ? 1 : -1)));
            pick.set(next);
            setCursor(next === last ? null : next);
          }}>
          {measured && renderPlot && <>
            <Animated.View pointerEvents="none" style={[styles.trace, traceReveal]}>
              <Animated.View style={[styles.traceImage, tracePosition]}>
                <Svg width={width} height={plot.height}>
                  <AnimatedPath animatedProps={lineProps} fill="none" stroke={line} strokeWidth={plot.stroke}
                    strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
              </Animated.View>
            </Animated.View>
            <Animated.View pointerEvents="none" style={[styles.guide, {backgroundColor: colors.muted}, guide]} />
            <Animated.View pointerEvents="none" style={[styles.dot, dot]}>
              <View style={[StyleSheet.absoluteFill, styles.halo, {backgroundColor: line}]} />
              <View style={styles.ring}><View style={[styles.core, {backgroundColor: line}]} /></View>
            </Animated.View>
          </>}
        </View>
      </GestureDetector>
      <View style={styles.ranges}>
        <RangePicker value={range} onChange={(next) => {
          setCursor(null);
          setRange(next);
        }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  amount: {flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', minHeight: 42},
  big: {...ds.font.figure, color: colors.ink, fontVariant: ['tabular-nums']},
  bigLong: {...ds.font.cents},
  small: {...ds.font.figureCents, color: colors.ink, fontVariant: ['tabular-nums']},
  smallLong: {...ds.font.heading},
  unit: {color: colors.soft},
  change: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: ds.space.sm, minHeight: 28},
  delta: {flexDirection: 'row', alignItems: 'center', gap: ds.space.xxs, borderRadius: ds.radius.full, paddingHorizontal: ds.space.md, paddingVertical: ds.space.xxs},
  deltaText: {...ds.font.label, fontVariant: ['tabular-nums']},
  ranges: {marginTop: ds.space.xs, marginBottom: -8},
  context: {...ds.font.secondary, color: colors.muted, fontVariant: ['tabular-nums']},
  // Room for the last point on the right, and the same on the left, so the line sits in the middle.
  plot: {height: plot.height, marginTop: ds.space.md, marginHorizontal: ds.space.sm},
  trace: {...StyleSheet.absoluteFill, overflow: 'hidden'},
  traceImage: {position: 'absolute', top: 0, left: 0, right: 0, bottom: 0},
  guide: {position: 'absolute', top: 4, bottom: 8, left: 0, width: 1},
  dot: {position: 'absolute', top: 0, left: 0, width: dotSize, height: dotSize, alignItems: 'center', justifyContent: 'center'},
  halo: {borderRadius: dotSize / 2, opacity: 0.16},
  ring: {width: 16, height: 16, borderRadius: ds.radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background},
  core: {width: 10, height: 10, borderRadius: ds.radius.full},
});

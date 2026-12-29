import { useIsFocused } from 'expo-router';
import { useId, useLayoutEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Mask, Path, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { easeOut } from '@/components/collector-motion';
import { Icon } from '@/components/collector-ui';
import { RollingNumber } from '@/components/motion-text';
import { RangePicker } from '@/components/range-picker';
import { colors, ds, glowFor, tintFor, toneFor } from '@/design';

import { defaultMarketRange, marketAmount, marketDate, marketDelta, marketHistory, marketPercentage, marketPrice, type MarketPosition, type MarketRange } from './market-data';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const morph = {duration: ds.motion.morph, easing: easeOut};
const plots = {
  portfolio: {height: 132, top: 16, bottom: 104, end: 12, stroke: 3},
  card: {height: 150, top: 20, bottom: 120, end: 41, stroke: 2.25},
} as const;
const dotSize = 24;
// Room left of the first point, so the round start of the line is not cut off.
const lead = 4;
// The fill under the line fades in from the left and out towards the last point.
const fadeIn = 44;
const fadeOut = 84;
/** From the top of the price to the bottom of the portfolio plot. */
export const portfolioChartHeight = 54 + 25 + 24 + plots.portfolio.height;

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

function BigAmount({halere, still}: {halere: number; still: boolean}) {
  const [whole, fraction] = marketPrice(halere).split(',');
  const long = whole.length > 6;
  const big = [styles.big, long && styles.bigLong];
  const small = [styles.small, long && styles.smallLong];
  // Digits roll after a change, but follow the finger directly while reading the chart.
  return (
    <View accessible accessibilityLabel={`${whole},${fraction} Kč`} style={styles.amount}>
      {still ? <>
        <Text style={big}>{whole}</Text>
        <Text style={small}>,{fraction}</Text>
      </> : <>
        <RollingNumber value={whole} style={big} />
        <RollingNumber value={`,${fraction}`} style={small} />
      </>}
      <Text style={[...small, styles.unit]}> Kč</Text>
    </View>
  );
}

export function MarketChart({positions, variant, range: controlledRange, onRangeChange, active = true, renderPlot = true}: {
  positions: readonly MarketPosition[]; variant: 'portfolio' | 'card';
  range?: MarketRange; onRangeChange?: (range: MarketRange) => void;
  active?: boolean; renderPlot?: boolean;
}) {
  const [ownRange, setOwnRange] = useState<MarketRange>(defaultMarketRange);
  const range = controlledRange ?? ownRange;
  const [cursor, setCursor] = useState<number | null>(null);
  const [width, setWidth] = useState(0);
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  const id = `price${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const portfolio = variant === 'portfolio';
  const plot = plots[variant];
  const lineWidth = Math.max(0, width - plot.end);

  const samples = useMemo(() => marketHistory(positions, range), [positions, range]);
  const last = samples.length - 1;
  const start = samples[0];
  const point = samples[Math.min(last, cursor ?? last)];
  const change = point.halere - start.halere;
  const percent = marketPercentage(change, start.halere);
  const total = samples[last].halere - start.halere;
  const line = glowFor(total);
  const tone = toneFor(change);

  const {ys, marks} = useMemo(() => {
    const values = samples.map(({halere}) => halere);
    const low = Math.min(...values);
    const high = Math.max(...values);
    const span = high - low;
    return {
      ys: values.map((value) => span ? plot.top + (high - value) / span * (plot.bottom - plot.top) : (plot.top + plot.bottom) / 2),
      marks: span ? [high, (high + low) / 2, low] : [],
    };
  }, [plot, samples]);

  // Cheap cards need a decimal place on the axis, others read better without it.
  const rounding = (marks[0] ?? 0) < 10000 ? 10 : 100;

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

  const lineProps = useAnimatedProps(() => ({d: smoothPath(blend(from.get(), to.get(), mix.get()), lineWidth)}));
  const areaProps = useAnimatedProps(() => {
    const current = blend(from.get(), to.get(), mix.get());
    return {d: `${smoothPath(current, lineWidth)}L${lineWidth} ${plot.height}L0 ${plot.height}Z`};
  });
  const traceReveal = useAnimatedStyle(() => ({transform: [{translateX: (width + lead) * (reveal.get() - 1)}]}));
  const tracePosition = useAnimatedStyle(() => ({transform: [{translateX: (width + lead) * (1 - reveal.get())}]}));
  const dot = useAnimatedStyle(() => {
    const current = blend(from.get(), to.get(), mix.get());
    const place = Math.max(0, Math.min(current.length - 1, pick.get()));
    const left = Math.floor(place);
    const right = Math.min(current.length - 1, left + 1);
    const y = current[left] + (current[right] - current[left]) * (place - left);
    return {
      opacity: Math.max(0, Math.min(1, (reveal.get() - 0.86) / 0.14)),
      transform: [
        {translateX: place / Math.max(1, current.length - 1) * lineWidth - dotSize / 2},
        {translateY: y - dotSize / 2},
        {scale: 1 + 0.25 * held.get()},
      ],
    };
  });
  const guide = useAnimatedStyle(() => ({
    opacity: held.get() * 0.4,
    transform: [{translateX: pick.get() / Math.max(1, last) * lineWidth}],
  }));

  const scrub = useMemo(() => Gesture.Pan().activateAfterLongPress(170)
    .onStart(({x}) => {
      const next = Math.max(0, Math.min(last, Math.round(x / Math.max(1, lineWidth) * last)));
      held.set(withTiming(1, {duration: 130, easing: easeOut}));
      pick.set(next);
      scheduleOnRN(setCursor, next);
    })
    .onUpdate(({x}) => {
      const next = Math.max(0, Math.min(last, Math.round(x / Math.max(1, lineWidth) * last)));
      if (next === pick.get()) return;
      pick.set(next);
      scheduleOnRN(setCursor, next);
    })
    .onFinalize((_event, success) => {
      if (!success && held.get() === 0) return;
      held.set(withTiming(0, {duration: ds.motion.state, easing: easeOut}));
      pick.set(withTiming(last, {duration: ds.motion.resize, easing: easeOut}));
      scheduleOnRN(setCursor, null);
    }), [held, last, lineWidth, pick]);

  const pointerDate = marketDate(point.time, range);

  return (
    <View>
      <BigAmount halere={point.halere} still={cursor !== null} />
      <View style={styles.change}>
        <View style={styles.delta}>
          {change !== 0 && <Icon name={change > 0 ? 'arrow-up-right' : 'arrow-down-right'} size={15} color={tone} />}
          <Text style={[styles.context, {color: tone}]}>{marketDelta(change)}</Text>
        </View>
        {percent && <View style={[styles.percent, {backgroundColor: tintFor(change)}]}><Text style={[styles.percentText, {color: tone}]}>{percent}</Text></View>}
        {cursor !== null && <Text style={styles.context}>{pointerDate}</Text>}
      </View>

      <GestureDetector gesture={scrub}>
        <View collapsable={false} style={[styles.plot, portfolio && styles.portfolioPlot, {height: plot.height}]} onLayout={({nativeEvent}) => setWidth(nativeEvent.layout.width)}
          accessible accessibilityRole="adjustable" accessibilityLabel={portfolio ? 'Collection value chart' : 'Card price chart'}
          accessibilityHint="Touch and hold, then drag to read a point on the chart"
          accessibilityValue={{text: `${marketPrice(point.halere)} Kč, ${pointerDate}`}}
          accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
          onAccessibilityAction={({nativeEvent}) => {
            const next = Math.max(0, Math.min(last, (cursor ?? last) + (nativeEvent.actionName === 'increment' ? 1 : -1)));
            pick.set(next);
            setCursor(next === last ? null : next);
          }}>
          {measured && renderPlot && <>
            {!portfolio && marks.map((value, index) => {
              const y = plot.top + index / 2 * (plot.bottom - plot.top);
              return <View key={index} pointerEvents="none" style={[styles.mark, {top: y - 7}]}>
                <View style={styles.grid} />
                <Text numberOfLines={1} style={styles.axis}>{marketAmount(Math.round(value / rounding) * rounding)}</Text>
              </View>;
            })}
            <Animated.View pointerEvents="none" style={[styles.trace, traceReveal]}>
              <Animated.View style={[styles.traceImage, tracePosition]}>
                {portfolio && <View style={StyleSheet.absoluteFill}>
                  <Svg width={width + lead} height={plot.height} viewBox={`${-lead} 0 ${width + lead} ${plot.height}`}>
                    <Defs>
                      <LinearGradient id={id} x1="0" x2="0" y1="0" y2={plot.height} gradientUnits="userSpaceOnUse">
                        <Stop offset="0" stopColor={line} stopOpacity={0.2} />
                        <Stop offset="0.6" stopColor={line} stopOpacity={0.06} />
                        <Stop offset="1" stopColor={line} stopOpacity={0} />
                      </LinearGradient>
                      <LinearGradient id={`${id}sides`} x1={-lead} x2={lineWidth} y1="0" y2="0" gradientUnits="userSpaceOnUse">
                        <Stop offset="0" stopColor={colors.black} />
                        <Stop offset={(lead + fadeIn) / (lead + lineWidth)} stopColor={colors.white} />
                        <Stop offset={1 - fadeOut / (lead + lineWidth)} stopColor={colors.white} />
                        <Stop offset="1" stopColor={colors.black} />
                      </LinearGradient>
                      {/* Fades the fill itself, so the page behind the chart stays visible. */}
                      <Mask id={`${id}mask`} x={-lead} y={0} width={width + lead} height={plot.height} maskUnits="userSpaceOnUse">
                        <Rect x={-lead} width={width + lead} height={plot.height} fill={`url(#${id}sides)`} />
                      </Mask>
                    </Defs>
                    <AnimatedPath animatedProps={areaProps} fill={`url(#${id})`} mask={`url(#${id}mask)`} />
                  </Svg>
                </View>}
                <Svg width={width + lead} height={plot.height} viewBox={`${-lead} 0 ${width + lead} ${plot.height}`}>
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
      <RangePicker value={range} onChange={(next) => {
        setCursor(null);
        setOwnRange(next);
        onRangeChange?.(next);
      }} />
    </View>
  );
}

const styles = StyleSheet.create({
  amount: {flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', minHeight: ds.size.row},
  big: {...ds.font.amount, color: colors.ink, fontVariant: ['tabular-nums']},
  bigLong: {...ds.font.amountLong},
  small: {...ds.font.cents, color: colors.ink, fontVariant: ['tabular-nums']},
  smallLong: {...ds.font.centsLong},
  unit: {color: colors.soft},
  change: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: ds.space.sm, minHeight: 21, marginTop: ds.space.xxs, paddingHorizontal: ds.space.lg},
  delta: {flexDirection: 'row', alignItems: 'center', gap: ds.space.hair},
  context: {...ds.font.secondary, color: colors.muted, fontVariant: ['tabular-nums']},
  percent: {borderRadius: ds.radius.full, paddingHorizontal: ds.space.sm, paddingVertical: ds.space.hair},
  percentText: {...ds.font.metaStrong, fontVariant: ['tabular-nums']},
  plot: {width: '100%', marginTop: ds.space.xl, marginBottom: ds.space.xs},
  portfolioPlot: {width: 'auto', marginHorizontal: ds.space.page, marginTop: ds.space.xxl, marginBottom: ds.space.lg},
  mark: {position: 'absolute', left: 0, right: 0, height: 14, flexDirection: 'row', alignItems: 'center'},
  grid: {flex: 1, height: 1, backgroundColor: colors.line, marginRight: 9},
  axis: {...ds.font.tiny, width: 32, color: colors.muted, fontVariant: ['tabular-nums']},
  trace: {...StyleSheet.absoluteFill, left: -lead, overflow: 'hidden'},
  traceImage: {position: 'absolute', top: 0, left: 0, right: 0, bottom: 0},
  guide: {position: 'absolute', top: 4, bottom: 8, left: 0, width: 1},
  dot: {position: 'absolute', top: 0, left: 0, width: dotSize, height: dotSize, alignItems: 'center', justifyContent: 'center'},
  halo: {borderRadius: dotSize / 2, opacity: 0.16},
  ring: {width: 16, height: 16, borderRadius: ds.radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background},
  core: {width: 10, height: 10, borderRadius: ds.radius.full},
});

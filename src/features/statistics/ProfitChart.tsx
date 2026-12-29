import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { colors, ds, type } from '@/design';
import { marketDate, marketRanges } from '@/features/collector/market-data';

import { wholePrice } from './change-text';
import type { ProfitPoint } from './timeline';

const height = 117;
// Room above the highest and below the lowest point.
const top = 11;
const bottom = 92;
const stroke = 2.25;
const dot = 4.5;
const dots = '2.25 4.5';
const longDates = marketRanges[3];

export function ProfitChart({points, startedAt, color}: {points: readonly ProfitPoint[]; startedAt: number; color: string}) {
  const [width, setWidth] = useState(0);
  const values = points.flatMap(({worth, paid}) => [worth, paid]);
  const low = Math.min(...values);
  const span = Math.max(...values) - low;
  // The dot and the round ends stay inside, so the lines keep to the margins of the page.
  const x = (index: number) => stroke / 2 + index / (points.length - 1) * (width - stroke / 2 - dot);
  const y = (value: number) => span ? bottom - (value - low) / span * (bottom - top) : (top + bottom) / 2;
  const at = (index: number, value: number) => [x(index).toFixed(1), y(value).toFixed(1)];
  const worthPath = points.map(({worth}, index) => `${index ? 'L' : 'M'}${at(index, worth).join(' ')}`).join('');
  // Paid moves only when copies come or go, so it goes up and down in steps.
  const paidPath = points.map(({paid}, index) => {
    const [across, down] = at(index, paid);
    if (index === 0) return `M${across} ${down}`;
    return paid === points[index - 1].paid && index < points.length - 1 ? '' : `H${across}V${down}`;
  }).join('');
  const first = points[0];
  const last = points[points.length - 1];

  return (
    <View accessible accessibilityRole="image" onLayout={({nativeEvent}) => setWidth(nativeEvent.layout.width)} style={styles.chart}
      accessibilityLabel={`Since ${marketDate(startedAt, longDates)}, worth went from ${wholePrice(first.worth)} to ${wholePrice(last.worth)}, paid from ${wholePrice(first.paid)} to ${wholePrice(last.paid)}`}>
      {width > 0 && <Svg width={width} height={height}>
        <Path d={paidPath} fill="none" stroke={colors.soft} strokeWidth={stroke} strokeDasharray={dots} strokeLinejoin="round" />
        <Path d={worthPath} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx={x(points.length - 1)} cy={y(last.worth)} r={dot} fill={color} />
      </Svg>}
    </View>
  );
}

/** Says which line is which and where it ends. */
export function LineKey({label, halere, color, line = color, dotted}: {label: string; halere: number; color: string; line?: string; dotted?: boolean}) {
  return (
    <View accessible style={styles.key}>
      <Svg width={12} height={4}>
        <Path d="M0 2H12" stroke={line} strokeWidth={stroke} strokeDasharray={dotted ? '2.4 2.4' : undefined} />
      </Svg>
      <Text style={[type.meta, styles.numbers, {color}]}>{label} {wholePrice(halere)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: {height, marginBottom: ds.space.xxs},
  key: {flexDirection: 'row', alignItems: 'center', gap: ds.space.xxs},
  numbers: {fontVariant: ['tabular-nums']},
});

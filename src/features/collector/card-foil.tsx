import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Line, Path, Pattern, Rect, Text as SvgText } from 'react-native-svg';

import { colors } from '@/design';
import type { Card, Variant } from '@/features/collection/data';

import { cardAspect, CardArtwork } from './cards';

type Area = {left: number; top: number; width: number; height: number};

const rainbow = ['#FF66AA', '#FFDD77', '#77FF99', '#77DDFF', '#BB88FF'] as const;
const spectrum = [...rainbow, ...rainbow, ...rainbow, rainbow[0]] as const;
const spread = 2.5;

// Every other rarity has artwork over the whole card.
const framedRarities = new Set(['Common', 'Uncommon', 'Rare', 'Holo Rare', 'Promo', 'None']);

function foilAreas(card: Card, variant: Variant, width: number, height: number): Area[] {
  if (variant === 'Normal') return [];
  if (card.rarity && !framedRarities.has(card.rarity)) return [{left: 0, top: 0, width, height}];
  const left = Math.round(width * 0.08);
  const top = Math.round(height * 0.11);
  const bottom = Math.round(height * 0.48);
  const art = {left, top, width: width - 2 * left, height: bottom - top};
  if (variant === 'Holofoil') return [art];
  return [
    {left: 0, top: 0, width, height: top},
    {left: 0, top, width: left, height: art.height},
    {left: width - left, top, width: left, height: art.height},
    {left: 0, top: bottom, width, height: height - bottom},
  ];
}

/** One window onto a rainbow shared by all of them, so the frame around the artwork reads as a single sheet of foil. */
function FoilWindow({area, width, height, light}: {area: Area; width: number; height: number; light: SharedValue<number>}) {
  const shine = useAnimatedStyle(() => ({
    transform: [{translateX: -light.get() * width * (spread - 1)}, {translateY: -light.get() * height * (spread - 1) * 0.6}],
  }));
  return (
    <View style={[styles.window, area]}>
      <Animated.View style={[styles.sheet, {left: -area.left, top: -area.top, width: width * spread, height: height * spread}, shine]}>
        <LinearGradient colors={spectrum} start={{x: 0, y: 0}} end={{x: 1, y: 0.45}} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
}

function Foil({areas, width, height}: {areas: Area[]; width: number; height: number}) {
  const reduced = useReducedMotion();
  const light = useSharedValue(0);
  useEffect(() => {
    if (!reduced) light.set(withRepeat(withTiming(1, {duration: 5000, easing: Easing.inOut(Easing.ease)}), -1, true));
  }, [light, reduced]);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.foil]}>
      {areas.map((area, index) => <FoilWindow key={index} area={area} width={width} height={height} light={light} />)}
    </View>
  );
}

const tile = 17;
const ballColors: Partial<Record<Variant, string>> = {
  'Poke Ball Reverse': '#FFFFFF', 'Master Ball Reverse': '#B98AE8', 'Love Ball Reverse': '#F59AC0',
  'Friend Ball Reverse': '#A6DB8B', 'Quick Ball Reverse': '#8FC3F2', 'Dusk Ball Reverse': '#7E8C86',
};

/** The small repeated mark of a patterned reverse, a hint of the real foil and not a copy of it. */
function FoilPattern({variant, areas, width, height}: {variant: Variant; areas: Area[]; width: number; height: number}) {
  const id = `foil${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const ball = ballColors[variant];
  if (!ball && variant !== 'Energy Reverse' && variant !== 'Team Rocket Reverse') return null;
  return (
    <Svg pointerEvents="none" width={width} height={height} style={[StyleSheet.absoluteFill, styles.pattern]}>
      <Defs>
        <Pattern id={id} patternUnits="userSpaceOnUse" width={tile} height={tile}>
          {ball ? <G>
            <Circle cx={8.5} cy={8.5} r={6} fill={ball} stroke="#3C4340" strokeWidth={0.8} />
            <Line x1={2.5} y1={8.5} x2={14.5} y2={8.5} stroke="#3C4340" strokeWidth={0.8} />
            <Circle cx={8.5} cy={8.5} r={1.8} fill="#FFFFFF" stroke="#3C4340" strokeWidth={0.8} />
          </G> : variant === 'Energy Reverse' ? <G>
            <Circle cx={8.5} cy={8.5} r={5.5} fill="none" stroke="#FFFFFF" strokeWidth={1.4} />
            <Path d="M9.6 5 6.6 9.1h1.9L7.4 12l3-4.1H8.5z" fill="#FFFFFF" />
          </G> : <SvgText x={8.5} y={12.5} fontSize={11} fontWeight="bold" textAnchor="middle" fill="#FFFFFF">R</SvgText>}
        </Pattern>
      </Defs>
      {areas.map((area) => <Rect key={`${area.left}-${area.top}`} x={area.left} y={area.top} width={area.width} height={area.height} fill={`url(#${id})`} />)}
    </Svg>
  );
}

/** Card picture with the shine of its variant drawn over it, the catalog has only one scan per card. */
export function VariantArtwork({card, variant, width}: {card: Card; variant: Variant; width: number}) {
  const height = Math.round(width / cardAspect);
  const areas = foilAreas(card, variant, width, height);
  const [loaded, setLoaded] = useState(false);
  const onReady = useCallback(() => setLoaded(true), []);
  return (
    <View style={[styles.card, {width, height}]}>
      <CardArtwork card={card} style={{width, height}} onReady={onReady} />
      {loaded && areas.length > 0 && <Foil areas={areas} width={width} height={height} />}
      {loaded && areas.length > 0 && <FoilPattern variant={variant} areas={areas} width={width} height={height} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {borderRadius: 5, overflow: 'hidden', isolation: 'isolate', backgroundColor: colors.surface},
  foil: {opacity: 0.4, mixBlendMode: 'hard-light'},
  pattern: {opacity: 0.55},
  window: {position: 'absolute', overflow: 'hidden'},
  sheet: {position: 'absolute'},
});

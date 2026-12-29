import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused } from 'expo-router';
import { useId, useMemo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { SensorType, useAnimatedReaction, useAnimatedSensor, useAnimatedStyle, useReducedMotion, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, Path, Stop, LinearGradient as SvgGradient } from 'react-native-svg';

import { colors } from '@/design';
import { foilBands, foilLayers, foilPaths, foilSizes, type FoilLayer } from './star-foil-layout';

// Two soft rainbows from corner to corner. Only stars that catch the light show them.
const rainbow = ['#E58A9B', '#E6B566', '#8CC79A', '#6FB7D6', '#9A92DE'];
const spectrum = [...rainbow, ...rainbow, rainbow[0]];

type Quaternion = {qx: number; qy: number; qz: number; qw: number};

/** How far the phone has turned since the page opened, in radians. */
function TiltSensor({tilt}: {tilt: SharedValue<number>}) {
  const {sensor} = useAnimatedSensor(SensorType.ROTATION, {interval: 32, adjustToInterfaceOrientation: true});
  const reference = useSharedValue<Quaternion | null>(null);
  const offset = useSharedValue(0);
  useAnimatedReaction(() => sensor.value, (sample) => {
    const {qx, qy, qz, qw} = sample;
    if (Math.abs(qx) + Math.abs(qy) + Math.abs(qz) + Math.abs(qw) < 0.9) return;
    const start = reference.get();
    if (!start) {
      reference.set({qx, qy, qz, qw});
      // Continues from the current light, so coming back to the page does not make it jump.
      offset.set(tilt.get());
      return;
    }
    const w = start.qw * qw + start.qx * qx + start.qy * qy + start.qz * qz;
    const x = start.qw * qx - start.qx * qw - start.qy * qz + start.qz * qy;
    const y = start.qw * qy + start.qx * qz - start.qy * qw - start.qz * qx;
    const side = w < 0 ? -1 : 1;
    const target = offset.get() + 2 * side * (y + x * 0.7);
    const step = (target - tilt.get()) * 0.22;
    if (Math.abs(step) > 0.0004) tilt.set(tilt.get() + step);
  });
  return null;
}

function Light({index, sizes, width, height, strength, tilt}: {
  index: number; sizes: readonly string[]; width: number; height: number; strength: number; tilt: SharedValue<number>;
}) {
  const id = `foil${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const light = useAnimatedStyle(() => ({
    opacity: strength * Math.max(0, Math.cos(tilt.get() * 7 - index / foilBands * Math.PI * 2)) ** 3,
  }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, light]}>
      <Svg width={width} height={height}>
        <Defs>
          <SvgGradient id={id} x1="0" y1="0" x2={width} y2={height} gradientUnits="userSpaceOnUse">
            {spectrum.map((color, stop) => <Stop key={stop} offset={stop / (spectrum.length - 1)} stopColor={color} />)}
          </SvgGradient>
        </Defs>
        {sizes.map((path, size) => <Path key={size} d={path} fill={`url(#${id})`} fillOpacity={foilSizes[size]} />)}
      </Svg>
    </Animated.View>
  );
}

function Layer({width, top, silver, light, drift, layout, tilt}: {
  width: number; top: number; silver: number; light: number; drift: number; layout: FoilLayer; tilt: SharedValue<number>;
}) {
  const paths = useMemo(() => foilPaths(width, layout), [layout, width]);
  // Near stars shift more than far ones, which gives the foil its depth.
  const shift = useAnimatedStyle(() => ({transform: [{translateX: Math.tanh(tilt.get() * 1.6) * drift}]}));
  return (
    <Animated.View style={[styles.layer, {top, width, height: layout.height}, shift]}>
      <Svg width={width} height={layout.height}>
        {foilSizes.map((opacity, size) => <Path key={size} d={paths.map((sizes) => sizes[size]).join('')}
          fill={colors.soft} fillOpacity={silver * opacity} />)}
      </Svg>
      {paths.map((sizes, index) => <Light key={index} index={index} sizes={sizes} width={width} height={layout.height} strength={light} tilt={tilt} />)}
    </Animated.View>
  );
}

/** Star foil of ex cards, silver at rest. A faint rainbow light runs across it diagonally as the phone tilts. */
export function StarFoil({width, near, height}: {
  width: number;
  /** Where the near stars end. Below that only the far ones continue, down to the full height. */
  near: number;
  height: number;
}) {
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  const tilt = useSharedValue(0);
  const layers = useMemo(() => foilLayers(near, height), [height, near]);
  return (
    <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.foil, {width, height}]}>
      {focused && !reduced && Platform.OS !== 'web' && <TiltSensor tilt={tilt} />}
      <Layer width={width} tilt={tilt} {...layers.far} />
      <Layer width={width} tilt={tilt} {...layers.near} />
      <LinearGradient colors={['#FFFFFF', '#FFFFFF00']} style={styles.fade} />
    </View>
  );
}

const styles = StyleSheet.create({
  foil: {position: 'absolute', top: 0, left: 0, overflow: 'hidden'},
  layer: {position: 'absolute', left: 0},
  fade: {position: 'absolute', top: 0, left: 0, right: 0, height: 36},
});

import { useLayoutEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, LinearTransition, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { ds } from '@/design';

import { easeOut } from './collector-motion';

const letterLayout = LinearTransition.duration(290).easing(easeOut);
const letterIn = FadeIn.duration(230).easing(easeOut);
const letterOut = FadeOut.duration(140).easing(easeOut);
const spin = {duration: ds.motion.roll, easing: Easing.bezier(0.23, 0.74, 0.22, 1)};

const canBlurText = Platform.OS === 'web' || (Platform.OS === 'android' && Number(Platform.Version) >= 31);
const dissolveTiming = {duration: ds.motion.change, easing: Easing.inOut(Easing.cubic)};

type MorphTextProps = Omit<TextProps, 'children'> & {
  value: string;
  from?: string;
  containerStyle?: StyleProp<ViewStyle>;
};

function WordDissolve({value, from, containerStyle, style, allowFontScaling, maxFontSizeMultiplier, numberOfLines, ...props}: MorphTextProps) {
  const reduced = useReducedMotion();
  const animate = !reduced && from !== undefined && from !== value;
  const progress = useSharedValue(animate ? 0 : 1);
  useLayoutEffect(() => {
    if (animate) progress.set(withTiming(1, dissolveTiming));
  }, [animate, progress]);

  const incoming = useAnimatedStyle(() => {
    const t = progress.get();
    const blur = Math.min(2, 1.4 * (1 - t) / Math.max(t, 0.1));
    return {
      opacity: t ** 0.85,
      ...(canBlurText ? {filter: 'blur(' + blur + 'px)'} : {}),
    };
  });
  const outgoing = useAnimatedStyle(() => {
    const t = 1 - progress.get();
    const blur = Math.min(2, 1.4 * (1 - t) / Math.max(t, 0.1));
    return {
      opacity: t ** 0.85,
      ...(canBlurText ? {filter: 'blur(' + blur + 'px)'} : {}),
    };
  });

  if (!animate) return (
    <View style={containerStyle}>
      <Text {...props} style={style} allowFontScaling={allowFontScaling}
        maxFontSizeMultiplier={maxFontSizeMultiplier} numberOfLines={numberOfLines}>{value}</Text>
    </View>
  );

  return (
    <View style={containerStyle}>
      <Animated.View style={incoming}>
        <Text {...props} style={style} allowFontScaling={allowFontScaling}
          maxFontSizeMultiplier={maxFontSizeMultiplier} numberOfLines={numberOfLines}>{value}</Text>
      </Animated.View>
      <Animated.View aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none"
        style={[styles.outgoing, outgoing]}>
        <Text style={style} allowFontScaling={allowFontScaling}
          maxFontSizeMultiplier={maxFontSizeMultiplier} numberOfLines={numberOfLines}>{from}</Text>
      </Animated.View>
    </View>
  );
}

export function MorphText({value, from, ...props}: MorphTextProps) {
  const [revision, setRevision] = useState({value, previous: from});
  if (revision.value !== value) setRevision({value, previous: revision.value});
  return <WordDissolve key={value} value={value} from={revision.previous} {...props} />;
}

const reel = '0\n1\n2\n3\n4\n5\n6\n7\n8\n9\n0\n1\n2\n3\n4\n5\n6\n7\n8\n9';

function RollingDigit({digit, direction, style, lineHeight}: {
  digit: number; direction: number; style?: StyleProp<TextStyle>; lineHeight: number;
}) {
  const target = useRef(digit);
  const position = useSharedValue(digit);
  const stride = useSharedValue(lineHeight);
  useLayoutEffect(() => {
    const previous = ((target.current % 10) + 10) % 10;
    const advance = (digit - previous + 10) % 10;
    if (advance === 0) return;
    target.current += direction < 0 ? advance - 10 : advance;
    position.set(withTiming(target.current, spin));
  }, [digit, direction, position]);

  const roll = useAnimatedStyle(() => {
    const slot = ((position.get() % 10) + 10) % 10;
    return {transform: [{translateY: -slot * stride.get()}]};
  });
  const face = [style, styles.digitText, {lineHeight}];
  return (
    <Animated.View layout={letterLayout} entering={direction === 0 ? undefined : letterIn} exiting={letterOut}>
      <View style={styles.digitWindow} onLayout={({nativeEvent}) => stride.set(nativeEvent.layout.height)}>
        <Text style={[face, styles.invisible]}>0</Text>
        <Animated.View style={[styles.reel, roll]}>
          <Text style={face}>{reel}</Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

function numberOf(text: string) {
  const normalized = text.replace(/\s/g, '').replace('−', '-');
  return Number(normalized.includes(',') ? normalized.replace(/\./g, '').replace(',', '.') : normalized);
}

export function RollingNumber({value, style}: {value: string | number; style?: StyleProp<TextStyle>}) {
  const text = String(value);
  const number = numberOf(text);
  const reduced = useReducedMotion();
  const [revision, setRevision] = useState({text, number, direction: 0});
  if (revision.text !== text) {
    setRevision({text, number, direction: Math.sign(number - revision.number)});
  }
  if (reduced || text.length > 12 || !Number.isFinite(number)) {
    return <Text numberOfLines={1} adjustsFontSizeToFit style={style}>{text}</Text>;
  }

  const font = StyleSheet.flatten(style);
  const lineHeight = font?.lineHeight ?? Math.ceil((font?.fontSize ?? 14) * 1.24);
  const decimal = Math.max(text.lastIndexOf(','), text.lastIndexOf('.'));
  const integer = decimal < 0 ? text : text.slice(0, decimal);
  let place = (integer.match(/\d/g)?.length ?? 0) - 1;

  return (
    <View accessible accessibilityLabel={text} style={styles.number}>
      <View aria-hidden importantForAccessibility="no-hide-descendants" style={styles.number}>
        {Array.from(text).map((character) => {
          if (/\d/.test(character)) {
            const key = place--;
            return <RollingDigit key={`digit:${key}`} digit={Number(character)}
              direction={revision.direction} style={style} lineHeight={lineHeight} />;
          }
          return <Animated.Text key={`mark:${character}:${place}`} layout={letterLayout}
            entering={revision.direction === 0 ? undefined : letterIn} exiting={letterOut} style={style}>{character}</Animated.Text>;
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  invisible: {opacity: 0},
  outgoing: {position: 'absolute', top: 0, left: 0, right: 0},
  number: {flexDirection: 'row', alignItems: 'baseline'},
  digitWindow: {overflow: 'hidden'},
  digitText: {fontVariant: ['tabular-nums'], includeFontPadding: false, flexShrink: 0},
  reel: {position: 'absolute', top: 0, left: 0, right: 0},
});

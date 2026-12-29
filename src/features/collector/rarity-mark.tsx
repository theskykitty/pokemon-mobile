import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors, rarityTones } from '@/design';

export const gold = rarityTones.gold;
const silver = rarityTones.silver;
const magenta = rarityTones.magenta;
const starPath = 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z';

/** Symbols as printed on the cards. A rarity without one of its own gets the plain star of a rare card. */
const marks: Partial<Record<string, {shape?: 'circle' | 'diamond'; stars?: number; color?: string}>> = {
  Common: {shape: 'circle'},
  Uncommon: {shape: 'diamond'},
  'Double rare': {stars: 2},
  'Ultra Rare': {stars: 2, color: silver},
  'Full Art Trainer': {stars: 2, color: silver},
  'Illustration rare': {color: gold},
  'Special illustration rare': {stars: 2, color: gold},
  'Hyper rare': {stars: 3, color: gold},
  'Mega Hyper Rare': {color: gold},
  'ACE SPEC Rare': {color: magenta},
};

export function Star({size, color = colors.ink}: {size: number; color?: string}) {
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={starPath} fill={color} /></Svg>;
}

export function RarityMark({rarity, size}: {rarity: string; size: number}) {
  const {shape, stars = 1, color = colors.ink} = marks[rarity] ?? {};
  if (shape) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        {shape === 'circle' ? <Circle cx={12} cy={12} r={7} fill={color} />
          : <Rect x={6} y={6} width={12} height={12} fill={color} transform="rotate(45 12 12)" />}
      </Svg>
    );
  }
  // More stars share the room of one, so every mark is about as wide.
  const starSize = stars === 1 ? size : size * (stars === 2 ? 0.72 : 0.6);
  return (
    <View style={{flexDirection: 'row', alignItems: 'center'}}>
      {Array.from({length: stars}, (_, index) => <Star key={index} size={starSize} color={color} />)}
    </View>
  );
}

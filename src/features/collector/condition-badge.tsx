import { StyleSheet, Text, View } from 'react-native';

import { conditionTones, ds } from '@/design';
import type { Condition } from '@/features/collection/data';

/**
 * Short names and colors of card conditions, from best to worst. `dot` stands alone without a name: the hue of the text
 * in a soft middle tone, all from step 8 of Radix Colors (teal, grass, yellow, orange, red, plum).
 */
export const conditionBadges: Record<Condition, {short: string; fill: string; ink: string; dot: string}> = {
  Mint: {short: 'M', ...conditionTones.Mint},
  'Near Mint': {short: 'NM', ...conditionTones['Near Mint']},
  'Lightly Played': {short: 'LP', ...conditionTones['Lightly Played']},
  'Moderately Played': {short: 'MP', ...conditionTones['Moderately Played']},
  'Heavily Played': {short: 'HP', ...conditionTones['Heavily Played']},
  Damaged: {short: 'D', ...conditionTones.Damaged},
};

export function ConditionBadge({condition, full = false}: {condition: Condition; /** The whole name instead of the short one. */ full?: boolean}) {
  const {short, fill, ink} = conditionBadges[condition];
  return (
    <View accessible accessibilityLabel={condition} style={[styles.badge, {backgroundColor: fill}]}>
      <Text style={[styles.label, {color: ink}]}>{full ? condition : short}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {minWidth: 24, minHeight: 22, borderRadius: ds.radius.full, paddingHorizontal: ds.space.sm, alignItems: 'center', justifyContent: 'center'},
  label: {...ds.font.badge},
});

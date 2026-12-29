import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';

import { colors } from '@/design';

export function DottedCanvas() {
  const pattern = `card-dots-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id={pattern} width={10} height={10} patternUnits="userSpaceOnUse">
            <Circle cx={2} cy={2} r={0.65} fill={colors.ink} opacity={0.13} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${pattern})`} />
      </Svg>
    </View>
  );
}

import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/collector-ui';
import { colors, ds } from '@/design';

import type { Expansion } from './sets';

export function ExpansionLogo({expansion, style}: {
  expansion: Expansion; style: {width: number; height: number};
}) {
  const [failedLogo, setFailedLogo] = useState<string>();
  const [failedCover, setFailedCover] = useState<string>();
  if (expansion.logo && failedLogo !== expansion.id) {
    return <Image source={expansion.logo} style={style} contentFit="contain" cachePolicy="memory-disk"
      onError={() => setFailedLogo(expansion.id)} />;
  }
  if (expansion.cover && failedCover !== expansion.id) {
    return <Image source={expansion.cover} style={[style, styles.cover]} contentFit="cover" contentPosition="top"
      cachePolicy="memory-disk" onError={() => setFailedCover(expansion.id)} />;
  }
  return <View style={[style, styles.placeholder]}><Icon name="sets" size={ds.icon.xl} color={colors.muted} /></View>;
}

const styles = StyleSheet.create({
  placeholder: {alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderRadius: ds.radius.small},
  cover: {borderRadius: ds.radius.small, backgroundColor: colors.surface},
});

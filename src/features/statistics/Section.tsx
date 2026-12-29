import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ds, type } from '@/design';

export function Section({title, children}: {title: string; children: ReactNode}) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[type.section, styles.title]}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {marginTop: ds.space.xxl},
  title: {marginBottom: ds.space.sm},
});

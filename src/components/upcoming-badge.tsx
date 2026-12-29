import { StyleSheet, Text, View } from 'react-native';

import { colors, ds } from '@/design';

/** Marks a page or a feature that still needs a lot of work. */
export function UpcomingBadge() {
  return <View style={styles.badge}><Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.text}>Upcoming</Text></View>;
}

const styles = StyleSheet.create({
  badge: {flexShrink: 0, borderRadius: ds.radius.full, paddingHorizontal: ds.space.sm, paddingVertical: ds.space.hair, backgroundColor: colors.negative},
  text: {...ds.font.tinyStrong, color: colors.white},
});

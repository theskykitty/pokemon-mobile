import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/collector-ui';
import { GlassButton, GlassSurface } from '@/components/glass';
import { colors, ds, type } from '@/design';
import { trackLabel, TrackMark, type TrackControl } from '@/features/tracking/tracking';

import { ExpansionLogo } from './expansion-logo';
import { SetBackdrop } from './set-backdrop';
import type { Expansion } from './sets';

/** The background of the pages of a set. */
export function SetPage({expansion, children}: {expansion: Expansion; children: ReactNode}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.page, {paddingTop: Math.max(insets.top, 24), paddingBottom: insets.bottom}]}>
      <SetBackdrop setId={expansion.catalogId} />
      {children}
    </View>
  );
}

/** The name of the set between two buttons. The first thing on the page, it scrolls away with it. */
export function SetToolbar({expansion, page, onBack, track}: {
  expansion: Expansion; /** Page below the set, shown as the last step of the path. */ page?: string; onBack: () => void; track?: TrackControl;
}) {
  return (
    <View style={styles.toolbar}>
      <GlassButton label="Back" onPress={onBack}><Icon name="back" /></GlassButton>
      <View style={styles.middle}>
        <GlassSurface style={styles.bubble}>
          {page ? <View accessible accessibilityRole="header" accessibilityLabel={`${expansion.name}, ${page}`} style={styles.path}>
            <Text numberOfLines={1} style={[type.row, styles.parent]}>{expansion.name}</Text>
            <Text style={[type.row, styles.slash]}>/</Text>
            <Text style={type.row}>{page}</Text>
          </View> : <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={type.row}>{expansion.name}</Text>}
        </GlassSurface>
      </View>
      {/* Without a button the name still stays in the middle. */}
      {track ? <GlassButton label={trackLabel(track)} selected={track.tracked} onPress={track.press}><TrackMark tracked={track.tracked} /></GlassButton> : <View style={styles.empty} />}
    </View>
  );
}

/** The bubble above it says the name. */
export function SetLogo({expansion}: {expansion: Expansion}) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.logo}>
      <ExpansionLogo expansion={expansion} style={{width: 200, height: 84}} />
    </View>
  );
}

/** A mark on the color of a set, light ones like yellow need a dark one. */
export function inkOn(color: string) {
  const [red, green, blue] = [1, 3, 5].map((start) => Number.parseInt(color.slice(start, start + 2), 16));
  return red * 0.299 + green * 0.587 + blue * 0.114 > 165 ? colors.ink : colors.white;
}

const styles = StyleSheet.create({
  page: {flex: 1, backgroundColor: colors.canvas},
  toolbar: {paddingTop: ds.space.sm, flexDirection: 'row', alignItems: 'center', gap: ds.space.md},
  middle: {flex: 1, minWidth: 0, alignItems: 'center'},
  bubble: {maxWidth: '100%', height: ds.size.touch, paddingHorizontal: ds.space.lg},
  path: {maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: ds.space.xs},
  // A long name gives way, the page itself is always readable.
  parent: {flexShrink: 1, color: colors.muted},
  slash: {color: colors.muted},
  empty: {width: ds.size.touch},
  logo: {alignItems: 'center', paddingTop: ds.space.xxxl, paddingBottom: ds.space.lg},
});

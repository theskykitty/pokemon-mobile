import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { colors, ds } from '@/design';
import type { CatalogArtist } from '@/features/collection/catalog-entities';

export function ArtistAvatar({artist, size}: {artist: CatalogArtist; size: number}) {
  const initials = artist.name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase();
  return (
    <View style={[styles.avatar, {width: size, height: size, borderRadius: size / 2}]}>
      {artist.portrait ? <Image source={artist.portrait.source} accessibilityLabel={`Portrait of ${artist.name}`}
        contentFit="cover" style={StyleSheet.absoluteFill} /> : <Text style={[styles.initials, {fontSize: size * 0.3}]}>{initials}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {backgroundColor: colors.selected, overflow: 'hidden', alignItems: 'center', justifyContent: 'center'},
  initials: {fontFamily: ds.family.bold, color: colors.muted},
});

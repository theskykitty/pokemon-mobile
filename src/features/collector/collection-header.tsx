import { StyleSheet, View } from 'react-native';

import { IconButton } from '@/components/collector-ui';
import { colors, ds } from '@/design';

import { CollectorTitle } from './navigation';
import { TitleSearch } from './title-search';

/** Title with search and filter icons. The search field fades in in place of the title, at the same height. */
export function CollectionHeader({tools, query, onChangeQuery, filtered, onOpenFilters}: {
  /** An empty collection has nothing to search. */
  tools: boolean;
  query: string;
  onChangeQuery: (query: string) => void;
  filtered: boolean;
  onOpenFilters: () => void;
}) {
  return (
    <View style={styles.row}>
      <TitleSearch label="Search your collection" query={query} onChangeQuery={onChangeQuery} enabled={tools}>
        <CollectorTitle>Collection</CollectorTitle>
      </TitleSearch>
      {tools && <View style={styles.actions}>
        <View>
          <IconButton name="filter" label={filtered ? 'Sort and filter collection, filter applied' : 'Sort and filter collection'}
            iconSize={ds.icon.xl} style={styles.icon} onPress={onOpenFilters} />
          {filtered && <View pointerEvents="none" style={styles.dot} />}
        </View>
      </View>}
    </View>
  );
}

const styles = StyleSheet.create({
  // Same height and margins as the headers of the other tabs, so titles stay level.
  row: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: ds.size.button, marginVertical: ds.space.sm},
  // The icons end on the page margin, their touch areas reach past it.
  actions: {flexDirection: 'row', alignItems: 'center', marginRight: -11},
  icon: {backgroundColor: 'transparent'},
  dot: {
    position: 'absolute', top: 7, right: 9, width: 11, height: 11, borderRadius: ds.radius.full,
    borderWidth: 2, borderColor: colors.canvas, backgroundColor: colors.brand,
  },
});

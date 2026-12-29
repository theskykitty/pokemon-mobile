import { Link } from 'expo-router';
import { type ComponentType } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { entries } from './examples';
import { foundations } from './foundations';
import { Shell, useLayout } from './shell';
import { sans, site } from './site';

const cells: readonly {id: string; title: string; Example: ComponentType}[] = [
  ...entries.map(({id, title, demos: [{Example}]}) => ({id, title, Example})),
  ...foundations.map(({id, title, Preview}) => ({id, title, Example: Preview})),
];

/** Blocks that need more height than a cell has. */
const tall = new Set(['market-chart', 'card-chart']);

export function LibraryHome() {
  const {width, room} = useLayout();
  const columns = width >= 1536 ? 4 : width >= 1280 ? 3 : width >= 768 ? 2 : 1;
  // One hairline between cells, the last column ends exactly at the rail.
  const size = Math.floor((room - (columns - 1)) / columns);
  return (
    <Shell>
      <ScrollView>
        <View style={styles.grid}>
          {cells.map(({id, title, Example}, index) => (
            <View key={id} style={[styles.cell, {width: (index + 1) % columns === 0 ? room - (size + 1) * (columns - 1) : size, height: columns === 1 ? 320 : size}]}>
              <Link href={{pathname: '/components/[id]', params: {id}}} style={styles.title}><Text>{title}</Text></Link>
              {tall.has(id) && columns > 1 ? <View style={styles.smaller}><Example /></View> : <Example />}
            </View>
          ))}
          {/* The last row stays full, otherwise the color of the lines would show through. */}
          {Array.from({length: (columns - cells.length % columns) % columns}, (_, index) => <View key={index} style={[styles.cell, {flexGrow: 1, flexBasis: size, height: size}]} />)}
        </View>
      </ScrollView>
    </Shell>
  );
}

const styles = StyleSheet.create({
  grid: {flexDirection: 'row', flexWrap: 'wrap', gap: 1, backgroundColor: site.line},
  cell: {backgroundColor: site.canvas, alignItems: 'center', justifyContent: 'center', padding: 32, overflow: 'hidden'},
  smaller: {width: 340, marginTop: 24, alignItems: 'center', transform: [{scale: 0.78}]},
  title: {position: 'absolute', top: 16, left: 16, zIndex: 1, fontFamily: sans, fontSize: 14, lineHeight: 21, fontWeight: '500', color: site.subtle},
});

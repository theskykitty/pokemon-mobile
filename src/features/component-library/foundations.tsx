import { useState, type ComponentType } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, iconNames } from '@/components/collector-ui';
import { colors, ds, hues, type } from '@/design';
import tokens from '@/design/tokens.json';

import { TokenTable, TokenValue } from './editor';
import { mono, sans, site } from './site';

export type Section = {title: string; about?: string; Body: ComponentType};
export type Foundation = {id: string; title: string; about: string; Preview: ComponentType; sections: readonly Section[]};

const rows = (group: keyof typeof tokens, notes: Record<string, string> = {}, keys?: readonly string[]) =>
  (keys ?? Object.keys(tokens[group])).map((key) => ({path: `${group}.${key}`, about: notes[key]}));

const colorNotes: Record<string, string> = {
  background: 'Pages, sheets and text on dark buttons.', canvas: 'Page behind everything.', surface: 'Quiet fill of fields, rows and buttons.', selected: 'Chosen option, empty part of a ring.', line: 'Dividers and chart lines.', tint: 'Fill over anything, even over a picture.',
  ink: 'Main text and the main button.', muted: 'Secondary text.', faint: 'Placeholders.', soft: 'Decoration and large type only.',
  brand: 'Progress of collecting and active filters.', onBrand: 'Text on the brand color.',
  positive: 'Text of a gain.', positiveGlow: 'Lines and fills of a gain.', positiveTint: 'Background behind a gain.', negative: 'Text of a loss and destructive actions.', negativeGlow: 'Lines and fills of a loss.', negativeTint: 'Background behind a loss.', wish: 'Heart of the wishlist.',
};
const colorSections = [
  ['Surfaces', ['background', 'canvas', 'surface', 'selected', 'line', 'tint']],
  ['Text', ['ink', 'muted', 'faint', 'soft']],
  ['Brand', ['brand', 'onBrand', 'wish']],
  ['Gain and loss', ['positive', 'positiveGlow', 'positiveTint', 'negative', 'negativeGlow', 'negativeTint']],
] as const;
const named: readonly string[] = colorSections.flatMap(([, keys]) => [...keys]);

const Swatches = ({values}: {values: readonly string[]}) => <View style={styles.swatches}>{values.map((value, index) => <View key={index} style={[styles.swatch, {backgroundColor: value}]} />)}</View>;

const nested = (group: 'conditions') => Object.entries(tokens[group]).flatMap(([name, tones]) => Object.keys(tones).map((tone) => ({path: `${group}.${name}.${tone}`})));

function TextStyles() {
  return <View style={{gap: 12}}>
    {(Object.keys(tokens.text) as (keyof typeof tokens.text)[]).map((name) => (
      <View key={name} style={styles.text}>
        <View style={styles.sample}><Text style={type[name]}>Ampharos 1 240</Text></View>
        <View style={styles.settings}>
          <Text selectable style={styles.name}>{name}</Text>
          {(['font', 'size', 'line', 'tracking'] as const).map((key) => (
            <View key={key} style={styles.setting}><Text style={styles.key}>{key}</Text><TokenValue path={`text.${name}.${key}`} width={key === 'font' ? 78 : 48} /></View>
          ))}
        </View>
      </View>
    ))}
  </View>;
}

function Glyphs() {
  const [selected, setSelected] = useState('search');
  return <View style={styles.glyphs}>
    {iconNames.map((name) => (
      <Pressable key={name} accessibilityRole="button" accessibilityLabel={name} accessibilityState={{selected: name === selected}} onPress={() => setSelected(name)}
        style={[styles.glyph, name === selected && {backgroundColor: site.tint}]}>
        <Icon name={name} size={20} /><Text numberOfLines={1} style={styles.key}>{name}</Text>
      </Pressable>
    ))}
  </View>;
}

const table = (group: keyof typeof tokens, notes?: Record<string, string>) => function Table() { return <TokenTable rows={rows(group, notes)} wide={group === 'shadows'} />; };

export const foundations: readonly Foundation[] = [
  {id: 'colors', title: 'Colors', about: 'Neutral pages in black and white, with a glowing green and red for money.',
    Preview: () => <Swatches values={[colors.ink, hues.blue, colors.positiveGlow, colors.negativeGlow, colors.wish, hues.yellow, hues.violet, colors.selected]} />,
    sections: [
      ...colorSections.map(([title, keys]) => ({title, Body: () => <TokenTable rows={rows('colors', colorNotes, keys)} />})),
      {title: 'Dark and glass', about: 'Navigation, search, the inspector and glass over pictures.', Body: () => <TokenTable rows={rows('colors', {}, Object.keys(tokens.colors).filter((key) => !named.includes(key)))} />},
      {title: 'Chart hues', about: 'Saturated colors for bars and segments. Never for text.', Body: table('hues')},
      {title: 'Pokémon types', about: 'Dark enough for small text on white.', Body: table('types')},
      {title: 'Conditions', Body: () => <TokenTable rows={nested('conditions')} />},
      {title: 'Rarity', Body: table('rarity')},
    ]},
  {id: 'typography', title: 'Typography', about: 'Allo in three weights. Every text in the app is one of these styles.',
    Preview: () => <Text style={{fontFamily: ds.family.bold, fontSize: 96, lineHeight: 110, color: colors.ink}}>Aa</Text>, sections: [{title: 'Text styles', Body: TextStyles}]},
  {id: 'spacing', title: 'Spacing', about: 'Gaps, paddings and margins, in points.', Preview: () => <View style={{gap: 8}}>{[4, 8, 12, 16, 20, 24, 32].map((width) => <View key={width} style={{width: width * 4, height: 8, borderRadius: 2, backgroundColor: colors.ink}} />)}</View>,
    sections: [{title: 'Scale', Body: table('space', {page: 'Side margin of every page.', sheet: 'Side margin of every sheet.', cards: 'Between cards in a grid.'})}, {title: 'Sizes', Body: table('size', {touch: 'Smallest touch area.', button: 'Buttons.', field: 'Fields.', row: 'Rows in sheets.', rowTall: 'Rows in settings.', dock: 'Navigation dock.'})}]},
  {id: 'radius', title: 'Radius', about: 'Corners grow with the size of the element. Card pictures have their own.', Preview: () => <View style={{flexDirection: 'row', gap: 16}}>{(['small', 'medium', 'panel'] as const).map((name) => <View key={name} style={{width: 64, height: 64, borderRadius: ds.radius[name], backgroundColor: colors.ink}} />)}</View>,
    sections: [{title: 'Scale', Body: table('radius', {full: 'Buttons, pills and circles.', group: 'Groups of rows and fields.', panel: 'Large tiles.', sheet: 'Sheets and the menu.', art: 'Card in a grid.', artSmall: 'Smaller card.', artTiny: 'Card in a row.', artHero: 'Card on its own page.'})}]},
  {id: 'shadows', title: 'Shadows', about: 'Depth comes from light, not from frames.', Preview: () => <View style={{flexDirection: 'row', gap: 24}}>{(['control', 'card', 'floating'] as const).map((name) => <View key={name} style={{width: 64, height: 64, borderRadius: 16, backgroundColor: colors.background, boxShadow: tokens.shadows[name]}} />)}</View>,
    sections: [{title: 'Levels', Body: table('shadows')}]},
  {id: 'motion', title: 'Motion', about: 'Durations in milliseconds. Things start fast and settle.', Preview: () => <Text style={{fontFamily: mono, fontSize: 32, color: colors.ink}}>{ds.motion.change} ms</Text>,
    sections: [{title: 'Durations', Body: table('motion', {pressIn: 'Finger down.', pressOut: 'Finger up.', state: 'Checks and fades.', change: 'Tabs and switches.', resize: 'Sheets changing height.', morph: 'Chart changing range.', roll: 'Rolling digits.', draw: 'First drawing of a chart.'})}]},
  {id: 'icons', title: 'Icons', about: 'Feather, always in one of these sizes.', Preview: () => <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 20, width: 180}}>{iconNames.slice(0, 12).map((name) => <Icon key={name} name={name} />)}</View>,
    sections: [{title: 'Sizes', Body: table('icon')}, {title: 'Glyphs', Body: Glyphs}]},
];

const styles = StyleSheet.create({
  swatches: {flexDirection: 'row', flexWrap: 'wrap', gap: 10, width: 230},
  swatch: {width: 50, height: 50, borderRadius: 14},
  text: {borderWidth: 1, borderColor: site.line, borderRadius: 8, overflow: 'hidden', backgroundColor: site.base},
  sample: {paddingHorizontal: 16, paddingVertical: 20},
  settings: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 8, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1, borderTopColor: site.line, backgroundColor: site.canvas},
  name: {width: 96, fontFamily: mono, fontSize: 12, color: site.ink},
  setting: {flexDirection: 'row', alignItems: 'center', gap: 6},
  key: {fontFamily: sans, fontSize: 12, color: site.subtle},
  glyphs: {flexDirection: 'row', flexWrap: 'wrap', borderWidth: 1, borderColor: site.line, borderRadius: 8, padding: 8, backgroundColor: site.base},
  glyph: {width: 95, height: 72, borderRadius: 8, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 4},
});

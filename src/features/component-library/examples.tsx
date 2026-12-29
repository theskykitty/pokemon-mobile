import { useState, type ComponentType, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { Avatar } from '@/components/avatar';
import { ActionButton, Field, Icon, IconButton, Pill, SearchField, Sheet } from '@/components/collector-ui';
import { FilterSheet } from '@/components/filter-sheet';
import { GlassButton, GlassSurface } from '@/components/glass';
import { MorphText, RollingNumber } from '@/components/motion-text';
import { RangePicker } from '@/components/range-picker';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { SelectCircle } from '@/components/select-circle';
import { SheetHeader } from '@/components/sheet-header';
import { TextTabs } from '@/components/text-tabs';
import { UpcomingBadge } from '@/components/upcoming-badge';
import { colors, ds, hues, type } from '@/design';
import { catalogArtists, getCardPokemon } from '@/features/collection/catalog-entities';
import { conditions, getCard, type Condition } from '@/features/collection/data';
import { ArtistAvatar } from '@/features/collector/artist-avatar';
import { CardChart, CardPrice } from '@/features/collector/card-chart';
import { CardArtwork, CardRow } from '@/features/collector/cards';
import { CollectionGridItem } from '@/features/collector/collection-grid-item';
import { CollectionIcon, collectionIcons } from '@/features/collector/collection-marks';
import { ConditionBadge } from '@/features/collector/condition-badge';
import { ConditionPicker } from '@/features/collector/condition-picker';
import { EvolutionIsland, PokemonTypes } from '@/features/collector/evolution';
import { MarketChart } from '@/features/collector/market-chart';
import { defaultMarketRange, marketValue, type MarketRange } from '@/features/collector/market-data';
import { DockPreview } from '@/features/collector/navigation';
import { collectionActionFill, collectionActionHeight, OwnedButton, useCollectionActionProgress } from '@/features/collector/owned-button';
import { RarityMark } from '@/features/collector/rarity-mark';
import { TitleSearch } from '@/features/collector/title-search';
import { ExpansionLogo } from '@/features/expansions/expansion-logo';
import { expansions } from '@/features/expansions/sets';
import { CountBars } from '@/features/statistics/CountBars';
import { Parts } from '@/features/statistics/Parts';
import { TogglePills } from '@/features/statistics/TogglePills';
import { entities, EntityRow } from '@/features/tracking/entities';
import { ProgressDial, ProgressRing } from '@/features/tracking/progress';
import { TrackButton } from '@/features/tracking/tracking';

type Prop = readonly [name: string, type: string, fallback: string, about: string];
type Demo = {title: string; about?: string; Example: ComponentType; code: string};
export type Entry = {
  id: string; title: string; group: 'Atoms' | 'Molecules' | 'Blocks'; about: string; file: string;
  demos: readonly [Demo, ...Demo[]]; props?: readonly Prop[]; tokens: readonly string[];
};

const sample = getCard('ampharos-090');
const [pokemon] = sample ? getCardPokemon(sample) : [];
const noop = () => {};
const position = sample ? [{card: sample, quantity: 1}] : [];

const Row = ({children}: {children: ReactNode}) => <View style={styles.row}>{children}</View>;
const Wide = ({children}: {children: ReactNode}) => <View style={styles.wide}>{children}</View>;

function Buttons() {
  const [added, setAdded] = useState(false);
  return <ActionButton icon={added ? 'check' : 'plus'} label={added ? 'Added' : 'Add a copy'} onPress={() => setAdded(!added)} />;
}

function IconButtons() {
  const [on, setOn] = useState(false);
  return <Row>
    <IconButton name="search" label="Search" onPress={noop} />
    <IconButton name="filter" label="Filter" selected={on} onPress={() => setOn(!on)} />
    <IconButton name="plus" label="Unavailable" disabled onPress={noop} />
  </Row>;
}

const Glasses = () => <View style={{alignItems: 'center', justifyContent: 'center'}}>
  {sample && <CardArtwork card={sample} style={{width: 220, borderRadius: ds.radius.artHero}} />}
  <View style={{position: 'absolute', flexDirection: 'row', gap: 10}}>
    <GlassButton label="Back" onPress={noop}><Icon name="back" /></GlassButton>
    <GlassSurface style={{height: ds.size.touch, paddingHorizontal: ds.space.lg}}><Text style={type.row}>Ampharos</Text></GlassSurface>
  </View>
</View>;

function Pills() {
  const [value, setValue] = useState('Normal');
  return <Row>{['Normal', 'Holofoil', 'Reverse'].map((item) => <Pill key={item} label={item} selected={item === value} onPress={() => setValue(item)} />)}</Row>;
}

function Fields() {
  return <Wide><Field accessibilityLabel="Purchase price" placeholder="Purchase price" keyboardType="decimal-pad" /></Wide>;
}

function Searches() {
  const [query, setQuery] = useState('');
  return <Wide><SearchField value={query} onChangeText={setQuery} placeholder="Search cards" /></Wide>;
}

function Circles() {
  return <Row><SelectCircle selected={false} /><SelectCircle selected /></Row>;
}

function Avatars() {
  return <Row><Avatar size={48} />{catalogArtists.slice(0, 3).map((artist) => <ArtistAvatar key={artist.id} artist={artist} size={48} />)}</Row>;
}

function Badges() {
  return <Row>{conditions.map((condition) => <ConditionBadge key={condition} condition={condition} />)}</Row>;
}

function FullBadges() {
  return <Row>{conditions.map((condition) => <ConditionBadge key={condition} condition={condition} full />)}</Row>;
}

function Rarities() {
  return <Row>{['Common', 'Uncommon', 'Rare', 'Double rare', 'Illustration rare', 'Special illustration rare', 'Hyper rare'].map((rarity) => <RarityMark key={rarity} rarity={rarity} size={24} />)}</Row>;
}

function Marks() {
  return <Row>{collectionIcons.map(({name}) => <CollectionIcon key={name} name={name} size={22} />)}</Row>;
}

function Types() {
  return <Row><PokemonTypes types={['Grass', 'Fire', 'Water', 'Electric', 'Psychic', 'Dragon']} /></Row>;
}

function Rings() {
  return <Row>{[0, 24, 68, 120].map((count) => <ProgressRing key={count} count={count} total={120} />)}</Row>;
}

function Dials() {
  return <Row><ProgressDial count={42} total={120} /><ProgressDial count={120} total={120} /></Row>;
}

const tabs = [{value: 'all', label: 'All cards'}, {value: 'missing', label: 'Missing'}] as const;
function Segments() {
  const [value, setValue] = useState<'all' | 'missing'>('all');
  return <Wide><SegmentedTabs options={tabs} value={value} onChange={setValue} /></Wide>;
}

const views = [{value: 'sets', label: 'Sets'}, {value: 'pokemon', label: 'Pokémon'}, {value: 'artists', label: 'Artists'}] as const;
function Texts() {
  const [value, setValue] = useState<(typeof views)[number]['value']>('sets');
  return <TextTabs options={views} value={value} onChange={setValue} />;
}

const modes = [{value: 'cards', label: 'Cards'}, {value: 'value', label: 'Value'}] as const;
function Toggles() {
  const [value, setValue] = useState<'cards' | 'value'>('cards');
  return <TogglePills options={modes} value={value} onChange={setValue} />;
}

function Ranges() {
  const [range, setRange] = useState<MarketRange>(defaultMarketRange);
  return <Wide><RangePicker value={range} onChange={setRange} /></Wide>;
}

function Tracks() {
  const [tracked, setTracked] = useState(false);
  return <TrackButton control={{name: 'Ampharos', tracked, press: () => setTracked(!tracked)}} />;
}

function ConditionPicks() {
  const [condition, setCondition] = useState<Condition>('Near Mint');
  return <View style={{width: 300}}><ConditionPicker value={condition} onChange={setCondition} width={300} /></View>;
}

function Titles() {
  const [query, setQuery] = useState('');
  return <Wide><TitleSearch label="Search sets" query={query} onChangeQuery={setQuery} atEdge><Text style={type.title}>Sets</Text></TitleSearch></Wide>;
}

const Artwork = () => sample ? <CardArtwork card={sample} style={{width: 132, borderRadius: ds.radius.art}} /> : null;
const Rows = () => sample ? <Wide><CardRow card={sample} caption="In collection" onPress={noop} /></Wide> : null;
const Logos = () => <Row>{expansions.slice(0, 2).map((expansion) => <ExpansionLogo key={expansion.id} expansion={expansion} style={{width: 120, height: 56}} />)}</Row>;

function Entities() {
  return <Wide>
    <EntityRow entity={entities.set[0]} count={64} total={120} onPress={noop} />
    <EntityRow entity={entities.pokemon[0]} count={3} total={14} onPress={noop} />
    <EntityRow entity={entities.artist[0]} count={0} total={9} onPress={noop} />
  </Wide>;
}

function Morphs() {
  const [step, setStep] = useState(0);
  const names = ['Mareep', 'Flaaffy', 'Ampharos'];
  return <View style={styles.stack}>
    <MorphText value={names[step]} style={type.title} />
    <ActionButton secondary label="Next" onPress={() => setStep((step + 1) % names.length)} />
  </View>;
}

function Numbers() {
  const [count, setCount] = useState(98);
  return <View style={styles.stack}>
    <RollingNumber value={count} style={type.display} />
    <Row>
      <IconButton name="minus" label="One less" onPress={() => setCount((value) => value - 1)} />
      <IconButton name="plus" label="One more" onPress={() => setCount((value) => value + 1)} />
    </Row>
  </View>;
}

function Bars() {
  return <Wide><CountBars color={hues.blue} unit="Kč" bars={[{label: '0–50', count: 42}, {label: '50–200', count: 27}, {label: '200–500', count: 11}, {label: '500+', count: 4}]} /></Wide>;
}

function Shares() {
  return <Wide><Parts parts={[
    {id: 'a', name: 'Obsidian Flames', value: 48, amount: '4 820 Kč', color: hues.orange},
    {id: 'b', name: '151', value: 31, amount: '3 110 Kč', color: hues.red},
    {id: 'c', name: 'Crown Zenith', value: 21, amount: '2 090 Kč', color: hues.violet},
  ]} /></Wide>;
}

function Gains() {
  return <Row>
    {([['+1 240 Kč', colors.positive, colors.positiveGlow, 'arrow-up-right'], ['−380 Kč', colors.negative, colors.negativeGlow, 'arrow-down-right']] as const).map(([label, ink, glow, icon]) => (
      <View key={label} style={styles.gain}><View style={[styles.glow, {backgroundColor: glow}]} /><Icon name={icon} size={ds.icon.sm} color={ink} /><Text style={[type.row, {color: ink}]}>{label}</Text></View>
    ))}
  </Row>;
}

const Dock = () => <DockPreview />;

function Owned() {
  const [quantity, setQuantity] = useState(0);
  const progress = useCollectionActionProgress(quantity > 0);
  const fill = useAnimatedStyle(() => ({backgroundColor: collectionActionFill(progress.get())}));
  return <Animated.View style={[styles.wide, {borderRadius: ds.radius.full}, fill]}>
    <OwnedButton height={collectionActionHeight} quantity={quantity} celebration={quantity} ownership={progress} disabled={false}
      onCopies={() => setQuantity(0)} onAdd={() => setQuantity(quantity + 1)} />
  </Animated.View>;
}

function Sheets() {
  const [open, setOpen] = useState(false);
  return <>
    <ActionButton secondary label="Open sheet" onPress={() => setOpen(true)} />
    <Sheet visible={open} onClose={() => setOpen(false)}>
      <View style={{gap: ds.space.md, paddingBottom: ds.space.md}}>
        <SheetHeader title="Manage copies" onClose={() => setOpen(false)} />
        <Field accessibilityLabel="Purchase price" placeholder="Purchase price" />
        <ActionButton label="Done" onPress={() => setOpen(false)} />
      </View>
    </Sheet>
  </>;
}

function Filters() {
  const [open, setOpen] = useState(false);
  const [sort, setSort] = useState('value');
  const [condition, setCondition] = useState<string>();
  return <>
    <ActionButton secondary icon="filter" label="Filters" onPress={() => setOpen(true)} />
    <FilterSheet visible={open} onClose={() => setOpen(false)}
      sort={{value: sort, onChange: setSort, options: [{value: 'value', label: 'Value'}, {value: 'recent', label: 'Recently added'}]}}
      filters={[{key: 'condition', label: 'Condition', icon: 'shield', value: condition, onChange: setCondition,
        options: conditions.map((value) => ({value, label: value, mark: <ConditionBadge condition={value} />}))}]} />
  </>;
}

const Portfolio = () => <Wide><MarketChart positions={position} variant="portfolio" /></Wide>;
const Price = () => sample ? <Wide><CardPrice halere={marketValue(sample)} /><CardChart positions={position} /></Wide> : null;
const Evolution = () => pokemon ? <Wide><EvolutionIsland pokemon={pokemon} /></Wide> : null;
const GridItem = () => sample ? <View style={{width: 152}}>
  <CollectionGridItem card={sample} width={152} onOpen={noop} onManage={noop} copies={[
    {id: 'a', cardId: sample.id, quantity: 2, condition: 'Near Mint', variant: 'Holofoil'},
    {id: 'b', cardId: sample.id, quantity: 1, condition: 'Lightly Played', variant: 'Reverse Holofoil'},
  ]} />
</View> : null;

const ui = 'src/components/collector-ui.tsx';

export const entries: readonly Entry[] = [
  {id: 'button', title: 'Button', group: 'Atoms', file: ui, about: 'The main action of a page or a sheet.',
    demos: [
      {title: 'Primary', Example: Buttons, code: '<ActionButton icon="plus" label="Add a copy" onPress={add} />'},
      {title: 'Secondary', about: 'For an action beside the main one.', Example: () => <ActionButton secondary label="View details" onPress={noop} />, code: '<ActionButton secondary label="View details" onPress={open} />'},
      {title: 'Danger', about: 'Deletes something.', Example: () => <ActionButton danger label="Delete copy" onPress={noop} />, code: '<ActionButton danger label="Delete copy" onPress={remove} />'},
      {title: 'Disabled', Example: () => <ActionButton disabled label="Unavailable" onPress={noop} />, code: '<ActionButton disabled label="Unavailable" onPress={noop} />'},
    ],
    props: [['label', 'string', '-', 'Text of the button.'], ['icon', 'string', '-', 'Icon in front of the text.'], ['secondary', 'boolean', 'false', 'Quiet gray version.'], ['danger', 'boolean', 'false', 'Quiet gray version with a red label.'], ['disabled', 'boolean', 'false', 'Faded and not pressable.'], ['onPress', '() => void', '-', 'Runs on press.']],
    tokens: ['colors.ink', 'colors.surface', 'size.button', 'radius.full', 'space.lg', 'text.button.size', 'shadows.control']},
  {id: 'icon-button', title: 'Icon button', group: 'Atoms', file: ui, about: 'A round button with one icon and a 44 point touch area.',
    demos: [{title: 'States', Example: IconButtons, code: '<IconButton name="search" label="Search" onPress={open} />\n<IconButton name="filter" label="Filter" selected onPress={open} />\n<IconButton name="plus" label="Unavailable" disabled onPress={noop} />'}],
    props: [['name', 'string', '-', 'Name of the icon.'], ['label', 'string', '-', 'Read by screen readers.'], ['selected', 'boolean', 'false', 'Darker fill.'], ['disabled', 'boolean', 'false', 'Faded and not pressable.'], ['iconSize', 'number', 'icon.xxl', 'Size of the icon.'], ['iconColor', 'string', 'colors.ink', 'Color of the icon.']],
    tokens: ['size.touch', 'icon.xxl', 'colors.surface', 'colors.selected']},
  {id: 'glass', title: 'Glass', group: 'Atoms', file: 'src/components/glass.tsx', about: 'Buttons and labels that float over a page. The only glass of the app, the same as the close button of a card.',
    demos: [{title: 'Over a card', Example: Glasses, code: '<GlassButton label="Back" onPress={goBack}><Icon name="back" /></GlassButton>\n<GlassSurface style={label}><Text>Name</Text></GlassSurface>'}],
    props: [['target', 'GlassTarget', '-', 'The page to blur under the glass. The glass must lie outside it.'], ['label', 'string', '-', 'Read by screen readers. Button only.'], ['selected', 'boolean', 'false', 'State for screen readers. Button only.'], ['onPress', '() => void', '-', 'Runs on press. Button only.'], ['style', 'ViewStyle', '-', 'Size and spacing. Surface only.']],
    tokens: ['colors.glass', 'colors.glassEdge', 'colors.glassDense', 'size.touch', 'radius.full']},
  {id: 'pill', title: 'Pill', group: 'Atoms', file: ui, about: 'One choice out of a few short ones.',
    demos: [{title: 'Selection', Example: Pills, code: '<Pill label="Holofoil" selected={value === \'Holofoil\'} onPress={choose} />'}],
    props: [['label', 'string', '-', 'Text of the pill.'], ['selected', 'boolean', 'false', 'Filled with gray.'], ['onPress', '() => void', '-', 'Runs on press.']],
    tokens: ['colors.selected', 'size.touch', 'radius.full', 'space.lg']},
  {id: 'field', title: 'Field', group: 'Atoms', file: ui, about: 'A single line of text, usually inside a sheet.',
    demos: [{title: 'Default', Example: Fields, code: '<Field accessibilityLabel="Purchase price" placeholder="Purchase price" />'}],
    props: [['...props', 'TextInputProps', '-', 'Everything the native field takes.']], tokens: ['colors.surface', 'colors.faint', 'size.field', 'radius.group', 'space.lg']},
  {id: 'search-field', title: 'Search field', group: 'Atoms', file: ui, about: 'Field with a magnifier and a button that clears it.',
    demos: [{title: 'Default', Example: Searches, code: '<SearchField value={query} onChangeText={setQuery} placeholder="Search cards" />'}],
    props: [['value', 'string', '-', 'What is searched.'], ['onChangeText', '(text: string) => void', '-', 'Runs while typing.'], ['placeholder', 'string', '-', 'Hint and accessibility label.'], ['onDark', 'boolean', 'false', 'White version for a dark page.']],
    tokens: ['colors.surface', 'size.field', 'space.lg', 'space.md', 'icon.xxl']},
  {id: 'select-circle', title: 'Select circle', group: 'Atoms', file: 'src/components/select-circle.tsx', about: 'Shows whether an option is chosen.',
    demos: [{title: 'States', Example: Circles, code: '<SelectCircle selected={selected} />'}], props: [['selected', 'boolean', '-', 'Filled with a check.']], tokens: ['colors.soft', 'colors.ink', 'icon.xs', 'motion.state']},
  {id: 'avatar', title: 'Avatar', group: 'Atoms', file: 'src/components/avatar.tsx', about: 'The collector and the artists.',
    demos: [{title: 'Collector and artists', Example: Avatars, code: '<Avatar size={48} />\n<ArtistAvatar artist={artist} size={48} />'}], props: [['size', 'number', '40', 'Width and height.']], tokens: ['colors.selected', 'colors.muted']},
  {id: 'condition-badge', title: 'Condition badge', group: 'Atoms', file: 'src/features/collector/condition-badge.tsx', about: 'Condition of a card in its own color.',
    demos: [{title: 'Short', Example: Badges, code: '<ConditionBadge condition="Near Mint" />'}, {title: 'Full name', Example: FullBadges, code: '<ConditionBadge condition="Near Mint" full />'}],
    props: [['condition', 'Condition', '-', 'From Mint to Damaged.'], ['full', 'boolean', 'false', 'Whole name.']],
    tokens: ['conditions.Mint.fill', 'conditions.Near Mint.fill', 'conditions.Near Mint.ink', 'conditions.Lightly Played.fill', 'conditions.Moderately Played.fill', 'conditions.Heavily Played.fill', 'conditions.Damaged.fill']},
  {id: 'upcoming-badge', title: 'Upcoming badge', group: 'Atoms', file: 'src/components/upcoming-badge.tsx', about: 'Marks a page or a feature that still needs a lot of work.',
    demos: [{title: 'Default', Example: UpcomingBadge, code: '<UpcomingBadge />'}], tokens: ['colors.negative', 'colors.white', 'text.tinyStrong.size', 'radius.full']},
  {id: 'marks', title: 'Marks', group: 'Atoms', file: 'src/features/collector/collection-marks.tsx', about: 'Small colored signs of custom collections, rarity and Pokémon types.',
    demos: [{title: 'Custom collections', Example: Marks, code: '<CollectionIcon name="zap" size={22} />'}, {title: 'Rarity', Example: Rarities, code: '<RarityMark rarity="Double rare" size={24} />'}, {title: 'Pokémon types', Example: Types, code: "<PokemonTypes types={['Grass', 'Fire']} />"}],
    tokens: ['rarity.gold', 'rarity.silver', 'rarity.magenta', 'hues.pink', 'hues.yellow', 'hues.green', 'hues.blue', 'hues.orange', 'hues.violet', 'hues.fuchsia']},
  {id: 'progress', title: 'Progress', group: 'Atoms', file: 'src/features/tracking/progress.tsx', about: 'How much of a set, an artist or a Pokémon is collected. The brand color belongs to it.',
    demos: [{title: 'Ring', about: 'In lists.', Example: Rings, code: '<ProgressRing count={68} total={120} />'}, {title: 'Dial', about: 'On a detail page.', Example: Dials, code: '<ProgressDial count={42} total={120} />'}],
    props: [['count', 'number', '-', 'Collected cards.'], ['total', 'number', '-', 'All cards.'], ['onPress', '() => void', '-', 'Only on the dial.']], tokens: ['colors.brand', 'colors.selected', 'text.label.size']},
  {id: 'gain-loss', title: 'Gain and loss', group: 'Atoms', file: 'src/design/index.ts', about: 'Money going up or down. The text is a little darker than the same color in a line, so it stays readable.',
    demos: [{title: 'Text and glow', Example: Gains, code: 'const ink = toneFor(change);\nconst line = glowFor(change);\nconst fill = tintFor(change);'}], tokens: ['colors.positive', 'colors.positiveGlow', 'colors.positiveTint', 'colors.negative', 'colors.negativeGlow', 'colors.negativeTint']},

  {id: 'segmented-tabs', title: 'Segmented tabs', group: 'Molecules', file: 'src/components/segmented-tabs.tsx', about: 'Two to four views of the same page.',
    demos: [{title: 'Default', Example: Segments, code: '<SegmentedTabs options={tabs} value={tab} onChange={setTab} />'}], props: [['options', 'Option[]', '-', 'Value, label and an optional icon.'], ['value', 'string', '-', 'The chosen one.'], ['onChange', '(value) => void', '-', 'Runs on a change.']], tokens: ['colors.surface', 'colors.background', 'shadows.control', 'space.xxs', 'text.label.size', 'motion.change']},
  {id: 'text-tabs', title: 'Text tabs', group: 'Molecules', file: 'src/components/text-tabs.tsx', about: 'Tabs without a frame, for the top of a list.',
    demos: [{title: 'Default', Example: Texts, code: '<TextTabs options={views} value={view} onChange={setView} />'}], props: [['options', 'Option[]', '-', 'Value and label.'], ['value', 'string', '-', 'The chosen one.'], ['onChange', '(value) => void', '-', 'Runs on a change.']], tokens: ['colors.ink', 'colors.muted', 'space.xl', 'text.section.size', 'motion.change']},
  {id: 'toggle-pills', title: 'Toggle pills', group: 'Molecules', file: 'src/features/statistics/TogglePills.tsx', about: 'Small switch between two views of the same numbers.',
    demos: [{title: 'Default', Example: Toggles, code: '<TogglePills options={modes} value={mode} onChange={setMode} />'}], tokens: ['colors.selected', 'colors.muted', 'text.secondary.size', 'radius.full']},
  {id: 'range-picker', title: 'Range picker', group: 'Molecules', file: 'src/components/range-picker.tsx', about: 'Time range under a chart.',
    demos: [{title: 'Default', Example: Ranges, code: '<RangePicker value={range} onChange={setRange} />'}], tokens: ['colors.tint', 'colors.ink', 'colors.muted', 'text.metaStrong.size', 'motion.change']},
  {id: 'track-button', title: 'Track button', group: 'Molecules', file: 'src/features/tracking/tracking.tsx', about: 'Starts and stops tracking of a set, an artist or a Pokémon.',
    demos: [{title: 'Default', Example: Tracks, code: 'const control = useTrackControl(entity);\n<TrackButton control={control} />'}], tokens: ['colors.surface', 'size.touch', 'icon.xl', 'motion.change']},
  {id: 'condition-picker', title: 'Condition picker', group: 'Molecules', file: 'src/features/collector/condition-picker.tsx', about: 'The chosen condition as a wide block that opens into circles.',
    demos: [{title: 'Default', Example: ConditionPicks, code: '<ConditionPicker value={condition} onChange={setCondition} />'}], tokens: ['conditions.Near Mint.fill', 'conditions.Near Mint.ink', 'text.button.size', 'motion.resize']},
  {id: 'title-search', title: 'Title search', group: 'Molecules', file: 'src/features/collector/title-search.tsx', about: 'Page title whose magnifier turns it into a search field.',
    demos: [{title: 'Default', Example: Titles, code: '<TitleSearch label="Search sets" query={query} onChangeQuery={setQuery} atEdge>\n  <Text style={type.title}>Sets</Text>\n</TitleSearch>'}], tokens: ['colors.surface', 'size.field', 'text.title.size', 'icon.xl']},
  {id: 'card-artwork', title: 'Card artwork', group: 'Molecules', file: 'src/features/collector/cards.tsx', about: 'Picture of a card with a thin edge, so white cards do not melt into the page.',
    demos: [{title: 'Default', Example: Artwork, code: '<CardArtwork card={card} style={{width: 132, borderRadius: ds.radius.art}} />'}], tokens: ['radius.art', 'radius.artSmall', 'radius.artTiny', 'radius.artHero', 'colors.edge', 'shadows.card']},
  {id: 'card-row', title: 'Card row', group: 'Molecules', file: 'src/features/collector/cards.tsx', about: 'A card in a list with its price.',
    demos: [{title: 'Default', Example: Rows, code: '<CardRow card={card} caption="In collection" onPress={open} />'}], tokens: ['text.row.size', 'text.meta.size', 'space.md', 'radius.artTiny']},
  {id: 'entity-row', title: 'Entity row', group: 'Molecules', file: 'src/features/tracking/entities.tsx', about: 'One row for sets, artists and Pokémon alike.',
    demos: [{title: 'Set, Pokémon and artist', Example: Entities, code: '<EntityRow entity={entity} count={64} total={120} onPress={open} />'}], tokens: ['text.row.size', 'text.label.size', 'space.lg', 'space.md', 'colors.brand']},
  {id: 'set-logo', title: 'Set logo', group: 'Molecules', file: 'src/features/expansions/expansion-logo.tsx', about: 'Logo of a set. Without one it shows its cover or an icon.',
    demos: [{title: 'Default', Example: Logos, code: '<ExpansionLogo expansion={expansion} style={{width: 120, height: 56}} />'}], tokens: ['colors.surface', 'radius.small']},
  {id: 'morph-text', title: 'Morph text', group: 'Molecules', file: 'src/components/motion-text.tsx', about: 'Text that dissolves into another one.',
    demos: [{title: 'Default', Example: Morphs, code: '<MorphText value={name} style={type.title} />'}], tokens: ['motion.change', 'text.title.size']},
  {id: 'rolling-number', title: 'Rolling number', group: 'Molecules', file: 'src/components/motion-text.tsx', about: 'Digits roll to their new value.',
    demos: [{title: 'Default', Example: Numbers, code: '<RollingNumber value={count} style={type.display} />'}], tokens: ['motion.roll', 'text.display.size', 'text.display.line']},

  {id: 'navigation-dock', title: 'Navigation dock', group: 'Blocks', file: 'src/features/collector/navigation.tsx', about: 'The dark pill at the bottom of every page.',
    demos: [{title: 'Default', Example: Dock, code: '<DockPreview />'}], tokens: ['colors.ink', 'colors.dockSelected', 'colors.soft', 'shadows.dock', 'icon.xxl', 'motion.change']},
  {id: 'owned-button', title: 'Owned button', group: 'Blocks', file: 'src/features/collector/owned-button.tsx', about: 'Add a copy turns into the number of owned copies.',
    demos: [{title: 'Default', Example: Owned, code: '<OwnedButton quantity={quantity} ownership={progress} onAdd={add} onCopies={open} />'}], tokens: ['colors.ink', 'colors.glassEdge', 'colors.glassLine', 'colors.positive', 'colors.positiveGlow', 'text.control.size']},
  {id: 'sheet', title: 'Sheet', group: 'Blocks', file: ui, about: 'Panel from the bottom edge. Drag it down or tap outside to close it. Every sheet starts with the same header, its title is in the middle.',
    demos: [{title: 'Default', Example: Sheets, code: '<Sheet visible={open} onClose={close}>\n  <SheetHeader title="Manage copies" onClose={close} />\n</Sheet>'}],
    props: [['visible', 'boolean', '-', 'Open or closed.'], ['onClose', '() => void', '-', 'Asks to close.'], ['onDismissed', '() => void', '-', 'Runs once it is gone.'], ['dismissible', 'boolean', 'true', 'Whether a drag or a tap outside closes it.'], ['maxHeight', 'DimensionValue', "'87%'", 'Highest it can get.']],
    tokens: ['space.sheet', 'radius.sheet', 'colors.scrim', 'colors.handle', 'shadows.floating']},
  {id: 'filter-sheet', title: 'Filter sheet', group: 'Blocks', file: 'src/components/filter-sheet.tsx', about: 'Sort and filters of a page, every choice applies at once.',
    demos: [{title: 'Default', Example: Filters, code: '<FilterSheet visible={open} onClose={close} sort={sort} filters={filters} />'}], tokens: ['colors.surface', 'colors.selected', 'radius.group', 'size.row', 'space.lg']},
  {id: 'market-chart', title: 'Market chart', group: 'Blocks', file: 'src/features/collector/market-chart.tsx', about: 'Value of the collection. Hold and drag to read a point.',
    demos: [{title: 'Portfolio', Example: Portfolio, code: '<MarketChart positions={positions} variant="portfolio" />'}], props: [['positions', 'MarketPosition[]', '-', 'Cards and their quantity.'], ['variant', "'portfolio' | 'card'", '-', 'With or without a fill.'], ['range', 'MarketRange', '-', 'When the page controls it.']], tokens: ['colors.positiveGlow', 'colors.negativeGlow', 'colors.positiveTint', 'text.amount.size', 'text.cents.size', 'motion.draw', 'motion.morph']},
  {id: 'card-chart', title: 'Card chart', group: 'Blocks', file: 'src/features/collector/card-chart.tsx', about: 'Price of one card and its history.',
    demos: [{title: 'Default', Example: Price, code: '<CardPrice halere={value} />\n<CardChart positions={positions} />'}], tokens: ['colors.positiveGlow', 'colors.negativeGlow', 'text.figure.size', 'text.figureCents.size', 'motion.draw']},
  {id: 'collection-card', title: 'Collection card', group: 'Blocks', file: 'src/features/collector/collection-grid-item.tsx', about: 'An owned card. Copies stack behind it, the pills count them by condition.',
    demos: [{title: 'Default', Example: GridItem, code: '<CollectionGridItem card={card} copies={copies} width={152} onOpen={open} onManage={manage} />'}], tokens: ['radius.art', 'shadows.card', 'shadows.badge', 'conditions.Near Mint.dot', 'conditions.Lightly Played.dot', 'text.badge.size']},
  {id: 'evolution', title: 'Evolution', group: 'Blocks', file: 'src/features/collector/evolution.tsx', about: 'Where a Pokémon stands in its evolution.',
    demos: [{title: 'Default', Example: Evolution, code: '<EvolutionIsland pokemon={pokemon} />'}], tokens: ['colors.selected', 'radius.medium', 'types.Electric', 'text.metaStrong.size']},
  {id: 'count-bars', title: 'Count bars', group: 'Blocks', file: 'src/features/statistics/CountBars.tsx', about: 'Number of cards in each range.',
    demos: [{title: 'Default', Example: Bars, code: '<CountBars bars={bars} color={hues.blue} unit="Kč" />'}], tokens: ['hues.blue', 'hues.rest', 'radius.bar', 'space.sm']},
  {id: 'parts', title: 'Parts', group: 'Blocks', file: 'src/features/statistics/Parts.tsx', about: 'A whole split into colors with a row for each of them.',
    demos: [{title: 'Default', Example: Shares, code: '<Parts parts={parts} />'}], tokens: ['hues.orange', 'hues.red', 'hues.violet', 'radius.bar', 'radius.key']},
];

const styles = StyleSheet.create({
  row: {flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'center'},
  wide: {width: '100%', maxWidth: 340, alignSelf: 'center'},
  stack: {alignItems: 'center', gap: 16},
  gain: {flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12},
  glow: {width: 10, height: 10, borderRadius: 5},
});

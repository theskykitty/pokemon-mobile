import { Touch } from '@/components/collector-motion';
import { router, type Href } from 'expo-router';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { FlatList, Keyboard, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { SheetHeader } from '@/components/sheet-header';
import { TabEntrance } from '@/components/tab-entrance';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton, Field, Sheet } from '@/components/collector-ui';
import { UpcomingBadge } from '@/components/upcoming-badge';
import { ds, type } from '@/design';
import { CollectorTitle, useDockClearance, useDockScrollReset } from '@/features/collector/navigation';
import { TitleSearch } from '@/features/collector/title-search';
import { StatisticsPage } from '@/features/statistics/StatisticsPage';
import { entityDetail, EntityRow, type Entity } from '@/features/tracking/entities';
import { useEntitySearch } from '@/features/tracking/entity-search';
import { useProgress } from '@/features/tracking/progress';

import { destinations, isUpcoming, MoreIcon, openPage, palette, RoundControl, type IconName } from './shared';

type SheetContent = { title: string; body?: string; actions?: { label: string; onPress: () => void }[] };

function goBack() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/collection');
  }
}

/** Holds an icon without a background at the end of a page header. The icon ends on the page margin, its touch area reaches past it. */
export function HeaderIcon({children}: {children: ReactNode}) {
  return <View style={styles.headerIcon}>{children}</View>;
}

export function PageHeader({ title, action, upcoming }: { title: string; action?: ReactNode; upcoming?: boolean }) {
  return (
    <View style={styles.header}>
      <RoundControl name="back" label="Go back" onPress={goBack} />
      <HeaderTitle title={title} upcoming={upcoming} />
      {action ?? <View style={styles.headerSpacer} />}
    </View>
  );
}

function HeaderTitle({title, upcoming, style}: {title: string; upcoming?: boolean; style?: ViewStyle}) {
  return (
    <View style={[styles.headerTitleFrame, style]}>
      <CollectorTitle containerStyle={styles.headerTitleText} style={styles.headerTitle}>{title}</CollectorTitle>
      {upcoming && <UpcomingBadge />}
    </View>
  );
}

function MoreSheet({ content, onClose }: { content: SheetContent | null; onClose: () => void }) {
  // The words stay until the sheet is gone, an empty one would shrink on its way out.
  const [shown, setShown] = useState(content);
  if (content && content !== shown) setShown(content);
  return (
    <Sheet visible={content !== null} onClose={onClose}>
      <View style={styles.info}>
        <SheetHeader title={shown?.title ?? ''} onClose={onClose} />
        {shown?.body ? <Text style={[styles.secondaryText, styles.infoText]}>{shown.body}</Text> : null}
        {shown?.actions?.map(({ label, onPress }) => (
          <ActionButton
            key={label}
            secondary
            label={label}
            onPress={() => {
              onClose();
              onPress();
            }}
          />
        ))}
      </View>
    </Sheet>
  );
}

function Profile() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  const continueWithEmail = () => {
    setMessage('Account sync will be available in a later version.');
  };

  return (
    <>
      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>Email</Text>
        <Field
          style={styles.emailField}
          accessibilityLabel="Email"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          keyboardType="email-address"
          placeholder="you@example.com"
          value={email}
          onChangeText={setEmail}
          returnKeyType="go"
          onSubmitEditing={continueWithEmail}
        />
      </View>
      <ActionButton label="Continue with email" onPress={continueWithEmail} />
      {message ? <Text accessibilityLiveRegion="polite" style={styles.secondaryText}>{message}</Text> : null}
    </>
  );
}

function SettingsRow({
  label,
  icon,
  value,
  upcoming,
  last,
  danger,
  onPress,
}: {
  label: string;
  icon: IconName;
  value?: string;
  upcoming?: boolean;
  last?: boolean;
  danger?: boolean;
  onPress: () => void;
}) {
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={[label, value, upcoming && 'Upcoming'].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [styles.settingsRow, !last && styles.settingsDivider, pressed && styles.pressed]}>
      <Text style={[type.body, styles.settingsLabel, danger && styles.danger]}>{label}</Text>
      {value ? <Text style={type.body}>{value}</Text> : null}
      {upcoming && <UpcomingBadge />}
      <MoreIcon name={icon} size={ds.icon.lg} />
    </Touch>
  );
}

function Settings({ onInfo }: { onInfo: (content: SheetContent) => void }) {
  const info = (title: string, body: string) => () => onInfo({ title, body });
  return (
      <View style={styles.settingsGroups}>
        <TabEntrance order={1} style={styles.settingsGroup}>
          <SettingsRow label="Profile" value="Personal" icon="chevronRight" onPress={() => openPage('profile')} />
          <SettingsRow label="Price alerts" upcoming={isUpcoming('price-alerts')} icon="chevronRight" onPress={() => openPage('price-alerts')} />
          <SettingsRow label="Display" value="System" icon="select" onPress={info('Display', 'This preview uses the light appearance.')} />
          <SettingsRow label="Currency" value="CZK" icon="select" onPress={info('Currency', 'Purchase prices in your collection are entered in Czech koruna.')} />
          <SettingsRow label="Price source" value="Cardmarket" icon="select" last onPress={info('Price source', 'The preview shows example prices. Live Cardmarket prices will be connected later.')} />
        </TabEntrance>
        <TabEntrance order={2} style={styles.settingsGroup}>
          <SettingsRow label="Send feedback" icon="external" onPress={info('Send feedback', 'Use the project chat to share feedback on this preview.')} />
          <SettingsRow label="Support" icon="external" onPress={info('Support', 'Your collection is stored on this device. Open Collection to view or update your cards.')} />
          <SettingsRow label="Privacy" icon="external" onPress={info('Privacy', 'Collection changes stay on this device.')} />
          <SettingsRow label="Component library" icon="chevronRight" onPress={() => router.push('/components')} />
          <SettingsRow label="Licenses" icon="external" last onPress={info('Licenses', 'Pokémon imagery belongs to its respective rights holders. This preview is built with Expo and React Native.')} />
        </TabEntrance>
        <TabEntrance order={3} style={styles.settingsGroup}>
          <SettingsRow label="Log out" icon="logOut" danger last onPress={info('Log out', 'You are currently using a local profile.')} />
        </TabEntrance>
      </View>
  );
}

function openEntity(href: Href) {
  Keyboard.dismiss();
  router.push(href);
}

/** Page header whose title turns into a search field. */
export function SearchPageHeader({title, upcoming, ...search}: {
  title: string; upcoming?: boolean; label: string; query: string; onChangeQuery: (query: string) => void;
}) {
  return (
    <View style={styles.header}>
      <RoundControl name="back" label="Go back" onPress={goBack} />
      <TitleSearch {...search} atEdge>
        <HeaderTitle title={title} upcoming={upcoming} style={styles.searchTitleFrame} />
      </TitleSearch>
    </View>
  );
}

function CatalogPage({page, kind, title, label}: {page: string; kind: 'pokemon' | 'artist'; title: string; label: string}) {
  const list = useRef<FlatList<Entity>>(null);
  useDockScrollReset(`/more/${page}`, useCallback(() => list.current?.scrollToOffset({offset: 0, animated: false}), []));
  const {rows, query, setQuery, onScroll} = useEntitySearch(kind, list);
  const dockClearance = useDockClearance();
  const progressOf = useProgress();
  return (
    <FlatList ref={list} data={rows} keyExtractor={({key}) => key} style={styles.page} showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" scrollEventThrottle={32} onScroll={onScroll}
      initialNumToRender={9} maxToRenderPerBatch={8} windowSize={9}
      contentContainerStyle={[styles.pageScroll, styles.catalog, {paddingBottom: dockClearance}]}
      ListHeaderComponentStyle={styles.catalogHeader}
      ListHeaderComponent={<TabEntrance order={0}>
        <SearchPageHeader title={title} upcoming={isUpcoming(page)} label={label} query={query} onChangeQuery={setQuery} />
      </TabEntrance>}
      ListEmptyComponent={<Text accessibilityLiveRegion="polite" style={styles.noMatches}>No matches.</Text>}
      renderItem={({item, index}) => {
        const {count, total} = progressOf(item);
        return <TabEntrance order={1 + index}><EntityRow entity={item} meta={entityDetail(item)} count={count} total={total} onPress={openEntity} /></TabEntrance>;
      }} />
  );
}

export function MorePage({ page }: { page: string }) {
  if (page === 'pokedex') return <CatalogPage page={page} kind="pokemon" title="Pokédex" label="Search Pokémon" />;
  if (page === 'artists') return <CatalogPage page={page} kind="artist" title="Artists" label="Search artists" />;
  if (page === 'statistics') return <StatisticsPage header={<PageHeader title="Statistics" upcoming={isUpcoming(page)} />} />;
  return <PlainPage page={page} />;
}

function PlainPage({ page }: { page: string }) {
  const insets = useSafeAreaInsets();
  const dockClearance = useDockClearance();
  const [info, setInfo] = useState<SheetContent | null>(null);
  const destination = destinations.find((item) => item.key === page);
  const isSettings = page === 'settings';
  const contentStyle: ViewStyle = { paddingTop: ds.space.md, paddingBottom: Math.max(dockClearance, isSettings ? 24 : insets.bottom + 28) };

  return (
    <View style={styles.page}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.pageScroll, contentStyle]}>
        <TabEntrance order={0}><PageHeader
          title={destination?.label ?? 'More'}
          upcoming={isUpcoming(page)}
          action={page === 'profile' ? <RoundControl name="options" label="Profile options" onPress={() => setInfo({
            title: 'Profile',
            actions: [{ label: 'Settings', onPress: () => openPage('settings') }],
          })} /> : undefined}
        /></TabEntrance>
        {isSettings ? (
          <View style={styles.settingsContent}><Settings onInfo={setInfo} /></View>
        ) : <TabEntrance order={1} style={styles.content}>
          {page === 'profile' && <Profile />}
          {page === 'price-alerts' && <Text accessibilityRole="header" style={[type.secondary, styles.infoText]}>No price alerts</Text>}
          {!destination && <ActionButton label="Browse collection" onPress={() => openPage('collection')} />}
        </TabEntrance>}
      </ScrollView>
      <MoreSheet content={info} onClose={() => setInfo(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: palette.paper },
  pageScroll: { paddingHorizontal: ds.space.page },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: ds.space.md },
  catalog: { paddingTop: ds.space.md },
  catalogHeader: { marginBottom: ds.space.lg },
  headerIcon: {transform: [{translateX: 11}]},
  noMatches: { ...type.secondary, color: palette.muted, textAlign: 'center', paddingVertical: ds.space.lg },
  headerSpacer: { width: ds.size.touch, height: ds.size.touch },
  headerTitleFrame: {flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: ds.space.sm},
  headerTitleText: {flexShrink: 1},
  // The search icon reaches this far past the margin, without it the title would sit off center.
  searchTitleFrame: {paddingRight: 11},
  headerTitle: {...ds.font.heading, textAlign: 'center', color: palette.ink},
  content: { marginTop: ds.space.huge, gap: ds.space.xl },
  settingsContent: { marginTop: ds.space.xl },
  secondaryText: { ...ds.font.secondary, color: palette.secondary },
  info: { gap: ds.space.md, paddingBottom: ds.space.sm },
  infoText: { textAlign: 'center', paddingBottom: ds.space.md },
  pressed: { backgroundColor: palette.selected },
  emailField: { borderRadius: ds.radius.full },
  fieldGroup: { gap: ds.space.sm },
  fieldLabel: { ...ds.font.secondary, color: palette.ink },
  settingsGroups: { gap: ds.space.xl },
  settingsGroup: { backgroundColor: palette.fill, borderRadius: ds.radius.group, overflow: 'hidden' },
  settingsRow: { flexDirection: 'row', alignItems: 'center', minHeight: ds.size.rowTall, paddingHorizontal: ds.space.xl, gap: ds.space.md },
  settingsLabel: { flex: 1 },
  settingsDivider: { borderBottomColor: palette.paper, borderBottomWidth: StyleSheet.hairlineWidth },
  danger: { color: palette.danger },
});

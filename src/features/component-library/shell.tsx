import { Link, Stack } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Rect } from 'react-native-svg';

import { Icon } from '@/components/collector-ui';
import { colors } from '@/design';
import { goBack } from '@/features/collector/navigation';

import { entries } from './examples';
import { foundations } from './foundations';
import { mono, rail, sans, sidebarWidth, site } from './site';

export const groups = [
  {title: 'Foundations', items: foundations.map(({id, title}) => ({id, title}))},
  ...(['Atoms', 'Molecules', 'Blocks'] as const).map((group) => ({title: group, items: entries.filter((entry) => entry.group === group).map(({id, title}) => ({id, title}))})),
];

export function useLayout() {
  const {width} = useWindowDimensions();
  const wide = width >= 1024;
  return {width, wide, contents: width >= 1360, room: wide ? width - rail * 2 - sidebarWidth : width};
}

const Mark = () => (
  <Svg width={22} height={22} viewBox="0 0 22 22">
    <Rect x={8} y={3} width={11} height={15} rx={3} fill={colors.brand} transform="rotate(12 13.5 10.5)" />
    <Rect x={3} y={4} width={11} height={15} rx={3} fill={colors.ink} stroke={site.canvas} strokeWidth={1.5} />
  </Svg>
);

function NavLink({id, title, active, nested, onPress}: {id?: string; title: string; active: boolean; nested?: boolean; onPress?: () => void}) {
  const [hovered, setHovered] = useState(false);
  return (
    <Link href={id ? {pathname: '/components/[id]', params: {id}} : '/components'} replace asChild onPress={onPress}>
      <Pressable aria-current={active ? 'page' : undefined} onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)}
        style={StyleSheet.flatten([styles.link, nested && styles.nested, (active || hovered) && styles.linkFill])}>
        <Text style={[styles.linkText, active && styles.linkActive]}>{title}</Text>
      </Pressable>
    </Link>
  );
}

function Navigation({current, onNavigate}: {current?: string; onNavigate?: () => void}) {
  const [query, setQuery] = useState('');
  const [closed, setClosed] = useState<readonly string[]>([]);
  const wanted = query.trim().toLowerCase();
  return <>
    <View style={styles.search}>
      <Icon name="search" size={14} color={site.subtle} />
      <TextInput accessibilityLabel="Search" placeholder="Search..." placeholderTextColor={site.subtle} value={query} onChangeText={setQuery}
        autoCapitalize="none" autoCorrect={false} style={styles.searchInput} />
    </View>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.links}>
      {!wanted && <NavLink title="Home" active={current === undefined} onPress={onNavigate} />}
      {groups.map(({title, items}) => {
        const found = items.filter((item) => item.title.toLowerCase().includes(wanted));
        const open = wanted !== '' || !closed.includes(title);
        if (found.length === 0) return null;
        return <View key={title} style={styles.group}>
          <Pressable accessibilityRole="button" aria-expanded={open} style={styles.groupTitle}
            onPress={() => setClosed(closed.includes(title) ? closed.filter((item) => item !== title) : [...closed, title])}>
            <Text style={styles.groupText}>{title}</Text>
            <Icon name={open ? 'chevron-down' : 'chevron-right'} size={14} color={site.subtle} />
          </Pressable>
          {open && found.map((item) => <NavLink key={item.id} {...item} nested active={item.id === current} onPress={onNavigate} />)}
        </View>;
      })}
    </ScrollView>
  </>;
}

/** Frame of every library page: rail, sidebar and header. `title` shows in the header once the page title has scrolled away. */
export function Shell({current, title, children}: {current?: string; title?: string; children: ReactNode}) {
  const insets = useSafeAreaInsets();
  const {wide} = useLayout();
  const [menu, setMenu] = useState(false);
  const back = (
    <Pressable accessibilityRole="button" accessibilityLabel="Back to the app" onPress={goBack} style={styles.square}><Mark /></Pressable>
  );
  return (
    <View style={[styles.page, {paddingTop: insets.top}]}>
      <Stack.Screen options={{title: 'Collector UI'}} />
      {wide && <View style={[styles.rail, {borderRightWidth: 1}]}>{back}</View>}
      {wide && <View style={styles.sidebar}>
        <View style={styles.header}><Text style={styles.brand}>Collector</Text></View>
        <Navigation current={current} />
      </View>}
      <View style={styles.main}>
        <View style={[styles.header, styles.top]}>
          {!wide && back}
          <Text numberOfLines={1} style={[styles.brand, {flex: 1}]}>{wide ? title : title ?? 'Collector'}</Text>
          {wide ? <Text style={styles.package}>@/design</Text>
            : <Pressable accessibilityRole="button" accessibilityLabel={menu ? 'Close menu' : 'Open menu'} onPress={() => setMenu(!menu)} style={styles.square}>
              <Icon name={menu ? 'close' : 'list'} size={20} />
            </Pressable>}
        </View>
        {!wide && menu ? <View style={styles.menu}><Navigation current={current} onNavigate={() => setMenu(false)} /></View> : children}
      </View>
      {wide && <View style={[styles.rail, {borderLeftWidth: 1}]}><View style={styles.square} /></View>}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {flex: 1, flexDirection: 'row', backgroundColor: site.canvas},
  rail: {width: rail, borderColor: site.line},
  square: {width: rail, height: rail, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: site.line},
  sidebar: {width: sidebarWidth, borderRightWidth: 1, borderRightColor: site.line},
  main: {flex: 1, minWidth: 0},
  header: {height: rail, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: site.line},
  top: {gap: 8, paddingRight: 16},
  brand: {fontFamily: sans, fontSize: 16, lineHeight: 24, letterSpacing: -0.16, fontWeight: '600', color: site.ink},
  package: {fontFamily: mono, fontSize: 13, color: site.subtle},
  menu: {flex: 1},
  search: {height: 36, marginHorizontal: 12, marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: site.line, backgroundColor: site.base},
  searchInput: {flex: 1, minWidth: 0, height: 34, paddingVertical: 0, fontFamily: sans, fontSize: 13, color: site.ink},
  links: {paddingHorizontal: 12, paddingTop: 12, paddingBottom: 48},
  link: {display: 'flex', paddingHorizontal: 8, paddingVertical: 8, borderRadius: 8, marginBottom: 1},
  nested: {marginLeft: 8},
  linkFill: {backgroundColor: site.tint},
  linkText: {fontFamily: sans, fontSize: 13, lineHeight: 18.57, color: site.subtle},
  linkActive: {color: site.ink, fontWeight: '500'},
  group: {marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: site.line},
  groupTitle: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 8},
  groupText: {fontFamily: sans, fontSize: 13, lineHeight: 18.57, fontWeight: '500', color: site.ink},
});

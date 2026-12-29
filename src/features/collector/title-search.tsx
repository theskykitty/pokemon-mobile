import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { easeOut } from '@/components/collector-motion';
import { Icon, IconButton } from '@/components/collector-ui';
import { colors, ds } from '@/design';

/**
 * Title with a search icon that crossfade into a search field at the same place. Fills the free width of its row.
 * Both layers stay mounted, so the keyboard opens with the tap and a quick change of mind turns the fade around.
 */
export function TitleSearch({label, query, onChangeQuery, enabled = true, atEdge = false, children}: {
  label: string;
  query: string;
  onChangeQuery: (query: string) => void;
  /** Without anything to search only the title stays. */
  enabled?: boolean;
  /** The search icon is the last one in the row, so it ends on the page margin. */
  atEdge?: boolean;
  /** The title. */
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [opened, setOpened] = useState(false);
  const searching = enabled && (opened || query.length > 0);
  const progress = useSharedValue(searching ? 1 : 0);
  const titleStyle = useAnimatedStyle(() => ({opacity: 1 - progress.get()}));
  const fieldStyle = useAnimatedStyle(() => ({opacity: progress.get()}));

  useEffect(() => {
    const target = searching ? 1 : 0;
    progress.set(reduced ? target : withTiming(target, {duration: searching ? 150 : 120, easing: easeOut}));
  }, [progress, reduced, searching]);

  function open() {
    setOpened(true);
    input.current?.focus();
  }

  function close() {
    onChangeQuery('');
    setOpened(false);
    input.current?.blur();
  }

  return (
    <View style={styles.box}>
      <Animated.View aria-hidden={searching} pointerEvents={searching ? 'none' : 'auto'} style={[styles.title, titleStyle]}>
        {children}
        {enabled && <IconButton name="search" label={label} iconSize={ds.icon.xl} style={atEdge ? styles.edgeIcon : styles.icon} onPress={open} />}
      </Animated.View>
      {enabled && <Animated.View aria-hidden={!searching} pointerEvents={searching ? 'auto' : 'none'} style={[styles.fieldLayer, fieldStyle]}>
        <View style={styles.field}>
          <Icon name="search" size={ds.icon.xl} />
          <TextInput ref={input} accessibilityLabel={label} placeholder={label} placeholderTextColor={colors.faint}
            {...(Platform.OS === 'web' && {tabIndex: searching ? 0 : -1})}
            value={query} onChangeText={onChangeQuery} onFocus={() => setOpened(true)} onBlur={() => setOpened(false)}
            autoCapitalize="none" autoCorrect={false} returnKeyType="search" style={styles.input} />
          <IconButton name="close" label="Close search" iconSize={ds.icon.lg} style={styles.icon} onPress={close} />
        </View>
      </Animated.View>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {flex: 1, minWidth: 0},
  title: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: ds.space.md},
  // The field may be a little taller than the title, it must not move anything around.
  fieldLayer: {...StyleSheet.absoluteFill, flexDirection: 'row', alignItems: 'center'},
  icon: {backgroundColor: 'transparent'},
  // Its touch area reaches past the page margin.
  edgeIcon: {backgroundColor: 'transparent', marginRight: -11},
  field: {
    flex: 1, minWidth: 0, height: ds.size.field, borderRadius: ds.radius.full, paddingLeft: ds.space.lg, paddingRight: ds.space.xxs, flexDirection: 'row', alignItems: 'center',
    gap: ds.space.md, backgroundColor: colors.surface,
  },
  input: {...ds.input, flex: 1, minWidth: 0, alignSelf: 'stretch', paddingVertical: 0, color: colors.ink},
});

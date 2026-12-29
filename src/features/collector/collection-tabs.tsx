import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { tabMotion, Touch } from '@/components/collector-motion';
import { Icon } from '@/components/collector-ui';
import { colors, ds, type } from '@/design';

import { holdMs, holdTick } from './card-hold';
import { CollectionMark } from './collection-marks';
import type { CustomCollection } from './custom-collections';

export const allCards = 'all';

/** Looks and moves like the tabs of TextTabs, with room for an icon. */
function Tab({label, active, onPress, onHold, children}: {label: string; active: boolean; onPress: () => void; onHold?: () => void; children?: ReactNode}) {
  const selected = useSharedValue(active ? 1 : 0);
  useEffect(() => { selected.set(withTiming(active ? 1 : 0, tabMotion)); }, [active, selected]);
  const tone = useAnimatedStyle(() => ({color: interpolateColor(selected.get(), [0, 1], [colors.muted, colors.ink])}));
  return (
    <Touch accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{selected: active}} onPress={onPress} style={styles.tab}
      {...(onHold && {
        delayLongPress: holdMs,
        onLongPress: () => {
          holdTick();
          onHold();
        },
        accessibilityActions: [{name: 'hold', label: 'Edit collection'}],
        onAccessibilityAction: ({nativeEvent}) => { if (nativeEvent.actionName === 'hold') onHold(); },
      })}>
      {children}
      <Animated.Text style={[type.section, tone]}>{label}</Animated.Text>
    </Touch>
  );
}

/** All cards, then the custom collections, then a plus for another one. Holding a collection edits it. */
export function CollectionTabs({collections, value, margin, onChange, onEdit, onCreate}: {
  collections: readonly CustomCollection[];
  value: string;
  /** Side margin of the page. The strip scrolls through it, its first tab starts on it. */
  margin: number;
  onChange: (id: string) => void;
  onEdit: (id: string) => void;
  onCreate: () => void;
}) {
  const strip = useRef<ComponentRef<typeof ScrollView>>(null);
  const count = useRef(collections.length);
  return (
    <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      style={{marginHorizontal: -margin}} contentContainerStyle={[styles.strip, {paddingHorizontal: margin}]}
      onContentSizeChange={() => {
        // A new collection opens at the end of the strip.
        if (collections.length > count.current) strip.current?.scrollToEnd();
        count.current = collections.length;
      }}>
      <View accessibilityRole="tablist" style={styles.tabs}>
        <Tab label="All" active={value === allCards} onPress={() => onChange(allCards)} />
        {collections.map((collection) => (
          <Tab key={collection.id} label={collection.name} active={collection.id === value} onPress={() => onChange(collection.id)}
            onHold={() => onEdit(collection.id)}>
            <CollectionMark collection={collection} size={ds.icon.md} />
          </Tab>
        ))}
      </View>
      <Touch accessibilityRole="button" accessibilityLabel="New collection" hitSlop={6} onPress={onCreate} style={styles.add}>
        <View style={styles.fill}><Icon name="plus" size={ds.icon.sm} /></View>
      </Touch>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: {alignItems: 'center', gap: ds.space.xl},
  tabs: {flexDirection: 'row', gap: ds.space.xl},
  tab: {minHeight: ds.size.touch, flexDirection: 'row', alignItems: 'center', gap: ds.space.xs},
  add: {height: ds.size.touch, justifyContent: 'center'},
  fill: {width: 32, height: 32, borderRadius: ds.radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface},
});

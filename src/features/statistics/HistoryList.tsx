import { memo, useCallback, useMemo, useRef } from 'react';
import { AccessibilityInfo, Alert, StyleSheet, Text, View } from 'react-native';

import { Touch } from '@/components/collector-motion';
import { Icon } from '@/components/collector-ui';
import { colors, ds, type } from '@/design';
import { getCard, type Card } from '@/features/collection/data';
import { changedCard, copyKey, reversalOf, type Change } from '@/features/collection/history';
import { useHistory, useOwnership } from '@/features/collection/ownership';

import { changeIcons, dayLabel, describeChange } from './change-text';
import { saleColor } from './chart-colors';
import { openCard } from './movers';

export type HistoryItem =
  | {key: string; day: string}
  | {key: string; card: Card; change: Change; possible: boolean}
  | {key: string; started: number};

// A second tap of a double tap lands on Redo, which takes the place of Revert right away.
const doubleTapMs = 600;


const iconColors: Record<Change['kind'], string> = {add: colors.positive, remove: colors.negative, sell: saleColor, edit: colors.ink};

/** Every change to the copies from the newest, with a way to take each one back. */
export function useHistoryList(shown: boolean) {
  const {entries} = useOwnership();
  const {history, broken, setReverted} = useHistory();
  const lastTap = useRef({id: '', time: 0});

  const items = useMemo(() => {
    if (!shown || !history) return [];
    const owned = new Map<string, number>();
    for (const entry of entries) owned.set(copyKey(entry), (owned.get(copyKey(entry)) ?? 0) + entry.quantity);
    const rows: HistoryItem[] = [];
    let lastDay: string | undefined;
    const openDay = (time: number) => {
      const day = dayLabel(time);
      if (day !== lastDay) rows.push({key: `day ${day}`, day});
      lastDay = day;
    };
    for (const change of [...history.changes].reverse()) {
      const card = getCard(changedCard(change));
      if (!card) continue;
      const {taken} = reversalOf(change);
      openDay(change.time);
      rows.push({key: change.id, card, change, possible: !taken || (owned.get(copyKey(taken)) ?? 0) >= change.quantity});
    }
    const started = history.started.reduce((sum, {quantity}) => sum + quantity, 0);
    if (started > 0) {
      openDay(history.startedAt);
      rows.push({key: 'started', started});
    }
    return rows;
  }, [entries, history, shown]);

  const toggle = useCallback((change: Change, name: string) => {
    const time = Date.now();
    if (lastTap.current.id === change.id && time - lastTap.current.time < doubleTapMs) return;
    lastTap.current = {id: change.id, time};
    const reverted = !change.reverted;
    setReverted(change.id, reverted).then(
      () => AccessibilityInfo.announceForAccessibility(`${name} ${reverted ? 'reverted' : 'is back'}`),
      (failure: unknown) => Alert.alert('History', failure instanceof Error ? failure.message : 'Couldn’t save your collection. Try again.'),
    );
  }, [setReverted]);

  const empty = broken ? 'Couldn’t open your history.' : history ? 'No history yet.' : null;
  return {items, toggle, empty};
}

export function HistoryRow({item, onToggle}: {item: HistoryItem; onToggle: (change: Change, name: string) => void}) {
  if ('day' in item) return <Text accessibilityRole="header" style={styles.day}>{item.day}</Text>;
  if ('started' in item) return <StartedRow copies={item.started} />;
  return <ChangeRow card={item.card} change={item.change} possible={item.possible} onToggle={onToggle} />;
}

const ChangeRow = memo(function ChangeRow({card, change, possible, onToggle}: {
  card: Card; change: Change; possible: boolean; onToggle: (change: Change, name: string) => void;
}) {
  const {text, spoken} = describeChange(change);
  const action = change.reverted ? 'Redo' : 'Revert';
  return (
    <View style={styles.row}>
      <Touch accessibilityRole="button" accessibilityLabel={`${card.name}, ${spoken}${change.reverted ? ', reverted' : ''}`}
        onPress={() => openCard(card)} style={styles.change}>
        <RowIcon name={changeIcons[change.kind]} color={change.reverted ? colors.muted : iconColors[change.kind]} />
        <View style={styles.text}>
          <Text numberOfLines={1} style={[type.row, change.reverted && styles.reverted]}>{card.name}</Text>
          <Text style={type.meta}>{change.reverted ? 'Reverted' : text}</Text>
        </View>
      </Touch>
      {possible && <Touch accessibilityRole="button" accessibilityLabel={`${action} ${card.name}, ${spoken}`}
        onPress={() => onToggle(change, card.name)} style={styles.action}>
        <Text style={[type.secondary, styles.actionLabel]}>{action}</Text>
      </Touch>}
    </View>
  );
});

function StartedRow({copies}: {copies: number}) {
  return (
    <View accessible style={[styles.row, styles.change]}>
      <RowIcon name="collection" />
      <Text style={[type.row, styles.text]}>Started with {copies} {copies === 1 ? 'copy' : 'copies'}</Text>
    </View>
  );
}

function RowIcon({name, color}: {name: string; color?: string}) {
  return <View style={styles.icon}><Icon name={name} size={ds.icon.sm} color={color} /></View>;
}

const styles = StyleSheet.create({
  day: {...type.meta, paddingTop: ds.space.lg},
  row: {minHeight: ds.size.rowTall, flexDirection: 'row', alignItems: 'center'},
  change: {flex: 1, minWidth: 0, minHeight: ds.size.rowTall, paddingVertical: ds.space.sm, flexDirection: 'row', alignItems: 'center', gap: ds.space.md},
  icon: {width: 32, height: 32, borderRadius: ds.radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface},
  text: {flex: 1, minWidth: 0, gap: ds.space.hair},
  reverted: {color: colors.muted, textDecorationLine: 'line-through'},
  // The word ends on the page margin, its touch area reaches past it.
  action: {minHeight: ds.size.touch, justifyContent: 'center', paddingHorizontal: ds.space.md, marginRight: -12},
  actionLabel: {color: colors.muted},
});

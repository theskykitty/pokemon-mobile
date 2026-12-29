import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

import { easeOut, Touch } from '@/components/collector-motion';
import { IconButton } from '@/components/collector-ui';
import { colors, ds, type } from '@/design';
import { dateOf, dayOf, dayText, today } from '@/features/collection/purchase-day';

const cell = 40;
const weeks = 6;
const monthTitle = new Intl.DateTimeFormat('en-GB', {month: 'long', year: 'numeric'});
const monthName = new Intl.DateTimeFormat('en-GB', {month: 'short'});
const spokenDay = new Intl.DateTimeFormat('en-GB', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'});
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** The day copies were bought. A tap opens a calendar right in the row, choosing a day closes it. */
export function PurchaseDayRow({value, open, onToggle, onChange}: {
  value?: string; open: boolean; onToggle: () => void; onChange: (day: string) => void;
}) {
  const reduced = useReducedMotion();
  const text = value === undefined ? 'Add date' : value === today() ? 'Today' : dayText(value);
  return (
    <View style={styles.block}>
      <Touch accessibilityRole="button" accessibilityLabel={`Date bought, ${value ? text : 'not set'}`} accessibilityState={{expanded: open}}
        onPress={onToggle} style={styles.row}>
        <Text style={[type.secondary, styles.label]}>Date bought</Text>
        <Text style={[type.button, value === undefined && styles.muted]}>{text}</Text>
      </Touch>
      {open && <Animated.View entering={reduced ? undefined : FadeIn.duration(ds.motion.state).easing(easeOut)}>
        <Calendar value={value} onChange={onChange} />
      </Animated.View>}
    </View>
  );
}

/** Days of one month, or the months of one year after a tap on the title. Both are equally high, so nothing moves. */
function Calendar({value, onChange}: {value?: string; onChange: (day: string) => void}) {
  const now = today();
  const [current] = useState(() => new Date());
  const [shown, setShown] = useState(() => {
    const date = value ? dateOf(value) : new Date();
    return {year: date.getFullYear(), month: date.getMonth()};
  });
  const [months, setMonths] = useState(false);
  const last = shown.year === current.getFullYear() && (months || shown.month === current.getMonth());

  function move(delta: -1 | 1) {
    setShown(({year, month}) => {
      if (months) return {year: year + delta, month};
      const date = new Date(year, month + delta, 1);
      return {year: date.getFullYear(), month: date.getMonth()};
    });
  }

  const first = new Date(shown.year, shown.month, 1);
  // The week begins on Monday.
  const before = (first.getDay() + 6) % 7;
  const count = new Date(shown.year, shown.month + 1, 0).getDate();
  const title = months ? String(shown.year) : monthTitle.format(first);
  const unit = months ? 'year' : 'month';

  return (
    <View style={styles.calendar}>
      <View style={styles.header}>
        <IconButton name="back" label={`Previous ${unit}`} iconSize={ds.icon.lg} onPress={() => move(-1)} style={styles.arrow} />
        <Touch accessibilityRole="button" accessibilityLabel={months ? `${title}, show days` : `${title}, choose a month`}
          onPress={() => setMonths(!months)} style={styles.title}>
          <Text style={type.row}>{title}</Text>
        </Touch>
        <IconButton name="chevron-right" label={`Next ${unit}`} iconSize={ds.icon.lg} disabled={last} onPress={() => move(1)} style={styles.arrow} />
      </View>
      {months ? <View style={styles.months}>
        {Array.from({length: 12}, (_, month) => {
          const future = shown.year === current.getFullYear() && month > current.getMonth();
          const selected = month === shown.month && !future;
          return (
            <Touch key={month} accessibilityRole="button" accessibilityState={{selected, disabled: future}} disabled={future}
              onPress={() => {
                setShown({year: shown.year, month});
                setMonths(false);
              }} style={styles.month}>
              <View style={[styles.monthFill, selected && styles.selected]}>
                <Text style={[type.row, future && styles.future, selected && styles.selectedText]}>{monthName.format(new Date(shown.year, month, 1))}</Text>
              </View>
            </Touch>
          );
        })}
      </View> : <>
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.weekdays}>
          {weekdays.map((name) => <Text key={name} maxFontSizeMultiplier={1.2} style={[type.tiny, styles.weekday]}>{name}</Text>)}
        </View>
        <View style={styles.days}>
          {Array.from({length: before}, (_, index) => <View key={`empty-${index}`} style={styles.day} />)}
          {Array.from({length: count}, (_, index) => {
            const date = new Date(shown.year, shown.month, index + 1);
            const day = dayOf(date);
            const future = day > now;
            const selected = day === value;
            return (
              <Touch key={day} accessibilityRole="button" accessibilityLabel={spokenDay.format(date)} accessibilityState={{selected, disabled: future}}
                disabled={future} onPress={() => onChange(day)} style={styles.day}>
                <View style={[styles.dayFill, day === now && styles.today, selected && styles.selected]}>
                  <Text maxFontSizeMultiplier={1.2} style={[type.secondary, styles.number, future && styles.future, selected && styles.selectedText]}>{index + 1}</Text>
                </View>
              </Touch>
            );
          })}
        </View>
      </>}
    </View>
  );
}

const weekdayHeight = 24;
const styles = StyleSheet.create({
  block: {borderRadius: ds.radius.group, backgroundColor: colors.surface},
  row: {minHeight: ds.size.row, paddingHorizontal: ds.space.lg, flexDirection: 'row', alignItems: 'center', gap: ds.space.xs},
  label: {flex: 1, color: colors.muted},
  muted: {color: colors.muted},
  calendar: {paddingHorizontal: ds.space.sm, paddingBottom: ds.space.sm},
  header: {flexDirection: 'row', alignItems: 'center'},
  arrow: {backgroundColor: 'transparent'},
  title: {flex: 1, minHeight: ds.size.touch, alignItems: 'center', justifyContent: 'center'},
  weekdays: {height: weekdayHeight, flexDirection: 'row', alignItems: 'center'},
  weekday: {flex: 1, textAlign: 'center'},
  days: {height: cell * weeks, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start'},
  // A little under a seventh, rounding must never push Sunday to the next line.
  day: {width: '14.28%', height: cell, alignItems: 'center', justifyContent: 'center'},
  dayFill: {width: cell - ds.space.hair, height: cell - ds.space.hair, borderRadius: ds.radius.full, alignItems: 'center', justifyContent: 'center'},
  number: {fontVariant: ['tabular-nums']},
  today: {backgroundColor: colors.selected},
  selected: {backgroundColor: colors.ink},
  selectedText: {color: colors.background},
  future: {color: colors.soft},
  months: {height: weekdayHeight + cell * weeks, flexDirection: 'row', flexWrap: 'wrap'},
  month: {width: '33.33%', height: '25%', alignItems: 'center', justifyContent: 'center'},
  monthFill: {minWidth: 72, minHeight: ds.size.touch, borderRadius: ds.radius.full, alignItems: 'center', justifyContent: 'center'},
});

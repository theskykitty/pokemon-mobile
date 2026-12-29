import { Fragment, useCallback, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

import { colors, ds, type } from '@/design';

import { easeOut, Touch } from './collector-motion';
import { Icon, IconButton, Sheet, sheetPadding } from './collector-ui';
import { SelectCircle } from './select-circle';
import { SheetHeader } from './sheet-header';
import { useStepHeight } from './step-height';

export type FilterOption<Value extends string = string> = {
  value: Value;
  label: string;
  /** A mark the app already uses for this value, such as the condition badge. */
  mark?: ReactNode;
};
/** Only the page knows the exact values, the sheet hands back what it got in options. */
export type FilterGroup = {
  key: string;
  label: string;
  icon: string;
  options: readonly FilterOption[];
  value?: string;
  onChange: (value?: string) => void;
};
export type SortGroup = {
  label?: string;
  options: readonly FilterOption[];
  value: string;
  onChange: (value: string) => void;
};

type FilterSheetProps = {
  visible: boolean;
  onClose: () => void;
  sort?: SortGroup;
  filters: readonly FilterGroup[];
};

const sortStep = 'sort';
const optionLabel = (options: readonly FilterOption[], value: string) => options.find((option) => option.value === value)?.label ?? value;

/** Sort and filters of a page. Every choice applies at once, so the page should derive its list from a deferred value. */
export function FilterSheet({visible, onClose, sort, filters}: FilterSheetProps) {
  const reduced = useReducedMotion();
  /** Undefined is the overview, otherwise the sort or the filter whose values are open. */
  const [step, setStep] = useState<string>();
  const [switched, setSwitched] = useState(false);
  const {frame, onLayout, change, settle, reset: resetHeight} = useStepHeight();

  function go(next?: string, apply?: () => void) {
    change(() => {
      apply?.();
      setSwitched(true);
      setStep(next);
    });
  }

  const reset = useCallback(() => {
    resetHeight();
    setSwitched(false);
    setStep(undefined);
  }, [resetHeight]);

  const filter = filters.find(({key}) => key === step);
  const group = step === sortStep && sort ? {...sort, label: sort.label ?? 'Sort by'} : filter;
  const back = () => go();

  function pick(value: string) {
    if (step === sortStep) go(undefined, () => { if (value !== sort?.value) sort?.onChange(value); });
    else go(undefined, () => filter?.onChange(value === filter.value ? undefined : value));
  }

  return (
    <Sheet visible={visible} onClose={onClose} onBack={group ? back : undefined} onDismissed={reset}>
      <Animated.View onLayout={onLayout} style={[styles.frame, frame]}>
        <Animated.View key={group ? step : 'overview'} entering={reduced || !switched ? undefined : FadeIn.duration(170).easing(easeOut)} style={styles.body}>
          {group
            ? <Values label={group.label} options={group.options} value={group.value} onPick={pick} onBack={back} onNatural={settle} />
            : <Overview sort={sort} filters={filters} onClose={onClose} onOpen={go} onRemove={(removed) => change(() => removed.onChange(undefined))} onNatural={settle} />}
        </Animated.View>
      </Animated.View>
    </Sheet>
  );
}

function Overview({sort, filters, onClose, onOpen, onRemove, onNatural}: {
  sort?: SortGroup; filters: readonly FilterGroup[];
  onClose: () => void; onOpen: (step: string) => void; onRemove: (filter: FilterGroup) => void; onNatural: (height: number) => void;
}) {
  const applied = filters.filter(({value}) => value !== undefined);

  return (
    <ScrollView showsVerticalScrollIndicator={false} onContentSizeChange={(_width, size) => onNatural(size)}
      style={styles.scroll} contentContainerStyle={styles.overview}>
      <View style={styles.overviewTitle}><SheetHeader title={sort ? 'Sort and filter' : 'Filter'} onClose={onClose} /></View>
      {sort && <Rows>
        <Touch key={sortStep} accessibilityRole="button" accessibilityLabel={`${sort.label ?? 'Sort by'}, ${optionLabel(sort.options, sort.value)}`}
          onPress={() => onOpen(sortStep)} style={styles.row}>
          <Icon name="bar-chart-2" size={ds.icon.lg} />
          <Text style={[type.body, styles.label]}>{sort.label ?? 'Sort by'}</Text>
          <View style={styles.trailing}>
            <Text style={[type.secondary, styles.sortValue]}>{optionLabel(sort.options, sort.value)}</Text>
            <Icon name="chevron-right" size={ds.icon.md} color={colors.muted} />
          </View>
        </Touch>
      </Rows>}
      {applied.length > 0 && <Section label="Applied filters">
        {applied.map((filter) => {
          const value = optionLabel(filter.options, filter.value ?? '');
          return (
            <View key={filter.key} style={styles.applied}>
              <Touch accessibilityRole="button" accessibilityLabel={`${filter.label}, ${value}`} onPress={() => onOpen(filter.key)} style={styles.appliedText}>
                <Text style={[type.body, styles.appliedLabel]}>{filter.label}</Text>
                <View style={styles.value}><Text numberOfLines={1} style={type.row}>{value}</Text></View>
              </Touch>
              <IconButton name="close" label={`Remove ${filter.label} filter`} iconSize={ds.icon.md} onPress={() => onRemove(filter)} style={styles.remove} />
            </View>
          );
        })}
      </Section>}
      <Section label="All filters">
        {filters.map(({key, label, icon}) => (
          <Touch key={key} accessibilityRole="button" accessibilityLabel={label} onPress={() => onOpen(key)} style={styles.row}>
            <Icon name={icon} size={ds.icon.lg} />
            <Text style={[type.body, styles.label]}>{label}</Text>
            <Icon name="chevron-right" size={ds.icon.md} color={colors.muted} />
          </Touch>
        ))}
      </Section>
    </ScrollView>
  );
}

function Values({label, options, value, onPick, onBack, onNatural}: {
  label: string; options: readonly FilterOption[]; value?: string;
  onPick: (value: string) => void; onBack: () => void; onNatural: (height: number) => void;
}) {
  const sizes = useRef<{header?: number; content?: number}>({});
  function measured(part: 'header' | 'content', size: number) {
    sizes.current[part] = size;
    const {header, content} = sizes.current;
    if (header !== undefined && content !== undefined) onNatural(header + content);
  }

  return (
    <>
      <View onLayout={({nativeEvent}) => measured('header', nativeEvent.layout.height)} style={styles.headerSpace}>
        <SheetHeader title={label} onBack={onBack} />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} onContentSizeChange={(_width, size) => measured('content', size)}
        style={styles.scroll} contentContainerStyle={styles.values}>
        <Rows>
          {options.map((option) => (
            <Touch key={option.value} accessibilityRole="button" accessibilityLabel={option.label} accessibilityState={{selected: option.value === value}}
              onPress={() => onPick(option.value)} style={styles.row}>
              {option.mark}
              <Text style={[type.body, styles.label]}>{option.label}</Text>
              <SelectCircle selected={option.value === value} />
            </Touch>
          ))}
        </Rows>
      </ScrollView>
    </>
  );
}

function Section({label, children}: {label: string; children: ReactNode[]}) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[type.meta, styles.sectionLabel]}>{label}</Text>
      <Rows>{children}</Rows>
    </View>
  );
}

function Rows({children}: {children: ReactNode | ReactNode[]}) {
  const rows = Array.isArray(children) ? children : [children];
  return (
    <View style={styles.group}>
      {rows.map((row, index) => <Fragment key={index}>{index > 0 && <View style={styles.divider} />}{row}</Fragment>)}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {flexShrink: 1, overflow: 'hidden', marginHorizontal: -sheetPadding},
  body: {flexShrink: 1},
  scroll: {flexGrow: 0, flexShrink: 1},
  overview: {gap: ds.space.xl, paddingHorizontal: sheetPadding, paddingBottom: ds.space.sm},
  // As close to the rows as in the other steps.
  overviewTitle: {marginBottom: -8},
  values: {paddingHorizontal: sheetPadding, paddingBottom: ds.space.sm},
  section: {gap: ds.space.sm},
  sectionLabel: {paddingLeft: ds.space.lg},
  group: {borderRadius: ds.radius.group, overflow: 'hidden', backgroundColor: colors.surface},
  divider: {height: 1, backgroundColor: colors.background},
  row: {minHeight: ds.size.row, paddingHorizontal: ds.space.lg, paddingVertical: ds.space.sm, flexDirection: 'row', alignItems: 'center', gap: ds.space.md},
  label: {flex: 1, minWidth: 0},
  trailing: {flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: ds.space.xs},
  sortValue: {flexShrink: 1, textAlign: 'right', color: colors.muted},
  applied: {flexDirection: 'row', alignItems: 'center'},
  appliedText: {flex: 1, minWidth: 0, minHeight: ds.size.row, paddingLeft: ds.space.lg, paddingVertical: ds.space.sm, flexDirection: 'row', alignItems: 'center', gap: ds.space.md},
  appliedLabel: {maxWidth: '55%'},
  value: {flexShrink: 1, minHeight: 32, borderRadius: ds.radius.full, paddingHorizontal: ds.space.md, justifyContent: 'center', backgroundColor: colors.selected},
  // The cross ends on the same edge as the chevrons, its touch area reaches past it.
  remove: {backgroundColor: 'transparent', marginRight: 3},
  headerSpace: {paddingHorizontal: sheetPadding, paddingBottom: ds.space.md},
});

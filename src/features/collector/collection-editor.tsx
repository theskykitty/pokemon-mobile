import { useMemo, useState, type ReactNode } from 'react';
import { FlatList, Keyboard, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

import { easeOut, Touch } from '@/components/collector-motion';
import { ActionButton, Field, Icon, SearchField, Sheet, sheetPadding } from '@/components/collector-ui';
import { SelectCircle } from '@/components/select-circle';
import { colors, ds, type } from '@/design';
import { SheetHeader } from '@/components/sheet-header';
import { useStepHeight } from '@/components/step-height';
import type { Card } from '@/features/collection/data';

import { CardArtwork } from './cards';
import { CollectionIcon, collectionIcons, CollectionMark, collectionTints, ruleIcons, RuleMark, tintColor, tintOf, type CollectionTint } from './collection-marks';
import { catalogRuleValues, hasRule, isInCollection, ruleKeys, ruleLabels, ruleName, ruleValueLabel, ruleValues, type CustomCollection, type Rule, type RuleKey } from './custom-collections';

type Kind = 'smart' | 'manual';
type Step = 'kind' | 'form' | 'cards' | 'icon' | RuleKey;

const iconColumns = 6;
const pickerColumns = 3;
const pickerGap = ds.space.cards;

/** Creates or edits a custom collection. A smart one is filled by its rules, a manual one by hand. */
export function CollectionEditor({collection, owned, start, visible, onClose, onDismissed, onSave, onDelete}: {
  /** Without it a new one is created. */
  collection?: CustomCollection;
  owned: readonly Card[];
  start?: 'cards';
  visible: boolean;
  onClose: () => void;
  onDismissed: () => void;
  onSave: (collection: CustomCollection) => void;
  onDelete: (id: string) => void;
}) {
  const reduced = useReducedMotion();
  const window = useWindowDimensions();
  const [name, setName] = useState(collection?.name ?? '');
  const [rule, setRule] = useState(collection?.rule ?? {});
  const [icon, setIcon] = useState(collection?.icon);
  const [tint, setTint] = useState(collection?.tint);
  const [cardIds, setCardIds] = useState(collection?.cardIds ?? []);
  const [kind, setKind] = useState<Kind>(collection && !hasRule(collection.rule) ? 'manual' : 'smart');
  const [step, setStep] = useState<Step>(start ?? (collection ? 'form' : 'kind'));
  const [switched, setSwitched] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const {frame, onLayout, change, settle} = useStepHeight();
  // Lists with a search are tall, so results stay in view above the keyboard whether it covers the sheet or shrinks it.
  const tall = window.height * 0.8;
  const suggested = kind === 'smart' ? ruleName(rule) : '';
  const count = owned.filter((card) => isInCollection(card, {rule, cardIds})).length;
  const ready = kind === 'smart' ? hasRule(rule) : name.trim().length > 0;
  const previous = step === 'kind' ? undefined : step !== 'form' ? 'form' : collection ? undefined : 'kind';
  const back = previous && (() => go(previous));

  function go(next: Step, apply?: () => void) {
    Keyboard.dismiss();
    change(() => {
      apply?.();
      setConfirming(false);
      setSwitched(true);
      setStep(next);
    });
  }

  function choose(next: Kind) {
    go('form', () => {
      setKind(next);
      // Only what the chosen kind uses may stay behind.
      if (next === 'manual') setRule({});
      else setCardIds([]);
    });
  }

  /** Adds or removes a value. Without one the key goes back to any. */
  function pick(key: RuleKey, value?: string) {
    setRule((current) => {
      const {[key]: values = [], ...next}: Rule = current;
      if (value === undefined) return next;
      const changed = values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
      return changed.length > 0 ? {...next, [key]: changed} : next;
    });
  }

  function save() {
    Keyboard.dismiss();
    onSave({id: collection?.id ?? Date.now().toString(36), name: name.trim() || suggested || (collection?.name ?? ''), icon, tint, rule, cardIds});
  }

  function toggle(id: string) {
    setCardIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  return (
    <Sheet visible={visible} onClose={onClose} onDismissed={onDismissed} onBack={back}>
      <Animated.View onLayout={onLayout} style={[styles.frame, frame]}>
        <Animated.View key={step} entering={reduced || !switched ? undefined : FadeIn.duration(170).easing(easeOut)} style={styles.body}>
          {step === 'kind' ? (
            <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll} onContentSizeChange={(_width, size) => settle(size)}
              contentContainerStyle={styles.form}>
              <SheetHeader title="New collection" onClose={onClose} />
              <View style={styles.group}>
                <KindRow icon="zap" label="Smart" detail="Fills itself by a rule" onPress={() => choose('smart')} />
                <KindRow icon="collection" label="Manual" detail="You pick the cards" onPress={() => choose('manual')} />
              </View>
            </ScrollView>
          ) : step === 'form' ? (
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.scroll}
              onContentSizeChange={(_width, size) => settle(size)} contentContainerStyle={styles.form}>
              <SheetHeader title={collection ? 'Edit collection' : kind === 'smart' ? 'Smart collection' : 'Manual collection'} onBack={back} onClose={onClose} />
              <View style={styles.identity}>
                <Touch accessibilityRole="button" accessibilityLabel={`Icon, ${collectionIcons.find((item) => item.name === icon)?.label ?? 'none'}`}
                  onPress={() => go('icon')} style={styles.iconButton}>
                  {icon || hasRule(rule) ? <CollectionMark collection={{icon, tint, rule}} size={ds.icon.xxl} />
                    : <CollectionIcon name="star" color={colors.soft} size={ds.icon.xxl} />}
                </Touch>
                <Field accessibilityLabel="Collection name" placeholder={suggested || 'Name'} value={name} onChangeText={setName}
                  maxLength={40} returnKeyType="done" style={styles.field} />
              </View>
              {kind === 'smart' && <View style={styles.group}>
                {ruleKeys.map((key) => {
                  const values = rule[key] ?? [];
                  const names = values.map((value) => ruleValueLabel(key, value));
                  return (
                    <Row key={key} icon={ruleIcons[key]} label={ruleLabels[key]} value={names.length > 1 ? String(names.length) : names[0] ?? 'Any'}
                      spoken={names.join(', ')} onPress={() => go(key)}>
                      {values.slice(0, key === 'set' ? 2 : 3).map((value) => <RuleMark key={value} rule={key} value={value} size={26} />)}
                    </Row>
                  );
                })}
              </View>}
              {kind === 'manual' && <View style={styles.group}>
                <Row icon="collection" label="Cards" value={String(count)} onPress={() => go('cards')} />
              </View>}
              <View style={styles.actions}>
                <View style={!ready && styles.waiting}><ActionButton label={collection ? 'Save' : kind === 'smart' && count > 0 && ready ? `Create with ${count} ${count === 1 ? 'card' : 'cards'}` : 'Create collection'}
                  disabled={!ready} onPress={save} /></View>
                {collection && <ActionButton danger label={confirming ? 'Tap again to delete' : 'Delete collection'}
                  onPress={() => confirming ? onDelete(collection.id) : setConfirming(true)} />}
              </View>
            </ScrollView>
          ) : step === 'cards' ? (
            <View onLayout={() => settle(tall)} style={[styles.step, {height: tall}]}>
              <SheetHeader title="Cards" onBack={back} action={start === 'cards' ? 'Save' : 'Done'} onAction={start === 'cards' ? save : back} />
              <CardPicker owned={owned} picked={cardIds} onToggle={toggle} />
            </View>
          ) : step === 'icon' ? (
            <View onLayout={() => settle(tall)} style={[styles.step, {height: tall}]}>
              <SheetHeader title="Icon" onBack={back} action="Done" onAction={back} />
              <IconPicker icon={icon} tint={tintOf(tint, icon)} onIcon={(next, color) => {
                setIcon(next);
                // The color on screen stays, also when it only came from the icon before.
                setTint(color);
              }} onTint={setTint} />
            </View>
          ) : (
            <View onLayout={() => settle(tall)} style={[styles.step, {height: tall}]}>
              <SheetHeader title={ruleLabels[step]} onBack={back} action="Done" onAction={back} />
              <RuleOptions owned={owned} rule={step} values={rule[step] ?? []} onPick={(value) => pick(step, value)} />
            </View>
          )}
        </Animated.View>
      </Animated.View>
    </Sheet>
  );
}

function KindRow({icon, label, detail, onPress}: {icon: string; label: string; detail: string; onPress: () => void}) {
  return (
    <Touch accessibilityRole="button" accessibilityLabel={`${label}, ${detail}`} onPress={onPress} style={[styles.row, styles.kind]}>
      <Icon name={icon} size={ds.icon.lg} />
      <View style={styles.optionLabel}>
        <Text style={type.body}>{label}</Text>
        <Text style={type.meta}>{detail}</Text>
      </View>
      <Icon name="chevron-right" size={ds.icon.md} color={colors.muted} />
    </Touch>
  );
}

function Row({icon, label, value, spoken, onPress, children}: {icon: string; label: string; value: string; /** Full names when the value is only a count. */ spoken?: string; onPress: () => void; children?: ReactNode}) {
  return (
    <Touch accessibilityRole="button" accessibilityLabel={`${label}, ${spoken || value}`} onPress={onPress} style={styles.row}>
      <Icon name={icon} size={ds.icon.lg} />
      <Text style={type.body}>{label}</Text>
      <View style={styles.chosen}>
        {children}
        <Text numberOfLines={1} style={[type.secondary, styles.value]}>{value}</Text>
      </View>
      <Icon name="chevron-right" size={ds.icon.md} color={colors.muted} />
    </Touch>
  );
}

const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLocaleLowerCase();

/** Every value from the catalog, more can be chosen. First those chosen before, then those among owned cards with how many each one covers. */
function RuleOptions({owned, rule, values, onPick}: {owned: readonly Card[]; rule: RuleKey; values: readonly string[]; onPick: (value?: string) => void}) {
  // Only what was chosen on opening goes first, so rows stay put under the finger.
  const [first] = useState(values);
  const [query, setQuery] = useState('');
  const options = useMemo(() => {
    const counts = new Map<string, number>();
    for (const card of owned) for (const item of ruleValues(card, rule)) counts.set(item, (counts.get(item) ?? 0) + 1);
    return [...new Set([...counts.keys(), ...catalogRuleValues(rule)])]
      .map((id) => ({id, count: counts.get(id) ?? 0, label: ruleValueLabel(rule, id)}))
      .sort((a, b) => Number(first.includes(b.id)) - Number(first.includes(a.id)) || Number(b.count > 0) - Number(a.count > 0) || a.label.localeCompare(b.label));
  }, [first, owned, rule]);
  const wanted = plain(query.trim());
  const found = wanted ? options.filter(({label}) => plain(label).includes(wanted)) : [undefined, ...options];
  return (
    <>
      <SearchField placeholder={`Search ${rule === 'pokemon' ? 'Pokémon' : ruleLabels[rule].toLowerCase()}`} value={query} onChangeText={setQuery} />
      <FlatList data={found} extraData={values} removeClippedSubviews={false} keyExtractor={(option) => option?.id ?? 'any'} showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" initialNumToRender={10} style={[styles.list, styles.group]}
        renderItem={({item: option}) => {
          const selected = option ? values.includes(option.id) : values.length === 0;
          return (
            <Touch accessibilityRole="checkbox" accessibilityLabel={option ? `${option.label}, ${option.count} owned` : 'Any'} accessibilityState={{checked: selected}}
              onPress={() => onPick(option?.id)} style={styles.row}>
              {option && <View style={rule === 'set' ? styles.logo : styles.mark}><RuleMark rule={rule} value={option.id} size={34} /></View>}
              <Text numberOfLines={1} style={[type.body, styles.optionLabel]}>{option?.label ?? 'Any'}</Text>
              {option !== undefined && option.count > 0 && <Text style={[type.secondary, styles.number]}>{option.count}</Text>}
              <SelectCircle selected={selected} />
            </Touch>
          );
        }} />
      {found.length === 0 && <Text accessibilityLiveRegion="polite" style={[type.secondary, styles.nothing]}>Nothing found.</Text>}
    </>
  );
}

/** Colors on top, every icon below already wears the chosen one. Tapping the chosen icon again takes it away. */
function IconPicker({icon, tint, onIcon, onTint}: {
  icon?: string; tint: CollectionTint; onIcon: (icon: string | undefined, tint: CollectionTint) => void; onTint: (tint: CollectionTint) => void;
}) {
  const [query, setQuery] = useState('');
  const wanted = plain(query.trim());
  const found = wanted ? collectionIcons.filter(({label, words}) => plain(`${label} ${words}`).includes(wanted)) : collectionIcons;
  const color = tintColor(tint);
  return (
    <>
      <View accessibilityRole="radiogroup" accessibilityLabel="Color" style={styles.tints}>
        {collectionTints.map((item) => (
          <Touch key={item.name} accessibilityRole="radio" accessibilityLabel={item.label} accessibilityState={{checked: item.name === tint}}
            hitSlop={{top: 6, bottom: 6, left: 3, right: 3}} onPress={() => onTint(item.name)} style={[styles.tint, {backgroundColor: item.color}]}>
            {item.name === tint && <Icon name="check" size={ds.icon.md} color={colors.background} />}
          </Touch>
        ))}
      </View>
      <SearchField placeholder="Search icons" value={query} onChangeText={setQuery} />
      <FlatList data={found} extraData={`${icon} ${tint}`} removeClippedSubviews={false} numColumns={iconColumns} keyExtractor={({name}) => name}
        showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" initialNumToRender={12}
        ListEmptyComponent={<Text accessibilityLiveRegion="polite" style={[type.secondary, styles.nothing]}>Nothing found.</Text>}
        style={styles.pickerList}
        renderItem={({item}) => {
          const selected = item.name === icon;
          return (
            <Touch accessibilityRole="radio" accessibilityLabel={item.label} accessibilityState={{checked: selected}}
              onPress={() => onIcon(selected ? undefined : item.name, tint)} style={styles.iconCell}>
              <View style={[styles.iconFill, selected && {backgroundColor: color}]}>
                <CollectionIcon name={item.name} color={selected ? colors.background : color} size={ds.icon.xxl} />
              </View>
            </Touch>
          );
        }} />
    </>
  );
}

function CardPicker({owned, picked, onToggle}: {owned: readonly Card[]; picked: readonly string[]; onToggle: (id: string) => void}) {
  const [query, setQuery] = useState('');
  const wanted = plain(query.trim());
  const found = wanted ? owned.filter((card) => plain(`${card.name} ${card.set} ${card.number} ${card.rarity ?? ''}`).includes(wanted)) : owned;
  const width = Math.floor((useWindowDimensions().width - sheetPadding * 2 - pickerGap * (pickerColumns - 1)) / pickerColumns);
  return (
    <>
      <SearchField placeholder="Search your cards" value={query} onChangeText={setQuery} />
      <FlatList data={found} extraData={picked} removeClippedSubviews={false} numColumns={pickerColumns} keyExtractor={({id}) => id} showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        ListEmptyComponent={<Text accessibilityLiveRegion="polite" style={[type.secondary, styles.nothing]}>Nothing found.</Text>}
        style={styles.pickerList} columnWrapperStyle={styles.pickerRow} contentContainerStyle={styles.picker}
        renderItem={({item: card}) => {
          const selected = picked.includes(card.id);
          return (
            <Touch accessibilityRole="checkbox" accessibilityLabel={`${card.name}, ${card.set}, ${card.number}`} accessibilityState={{checked: selected}}
              onPress={() => onToggle(card.id)} style={{width}}>
              <CardArtwork card={card} style={styles.pickerCard} />
              <View style={styles.check}><SelectCircle selected={selected} /></View>
            </Touch>
          );
        }} />
    </>
  );
}

const styles = StyleSheet.create({
  frame: {flexShrink: 1, overflow: 'hidden', marginHorizontal: -sheetPadding},
  body: {flexShrink: 1},
  scroll: {flexGrow: 0, flexShrink: 1},
  form: {gap: ds.space.md, paddingHorizontal: sheetPadding, paddingBottom: ds.space.sm},
  step: {flexShrink: 1, gap: ds.space.md, paddingHorizontal: sheetPadding, paddingBottom: ds.space.sm},
  identity: {flexDirection: 'row', gap: ds.space.sm},
  iconButton: {width: ds.size.row, height: ds.size.row, borderRadius: ds.radius.group, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface},
  tints: {flexDirection: 'row', justifyContent: 'space-between'},
  tint: {width: 34, height: 34, borderRadius: ds.radius.full, alignItems: 'center', justifyContent: 'center'},
  iconCell: {width: `${100 / iconColumns}%`, height: 54, alignItems: 'center', justifyContent: 'center'},
  iconFill: {width: 44, height: 44, borderRadius: ds.radius.full, alignItems: 'center', justifyContent: 'center'},
  mark: {width: 34, alignItems: 'center'},
  logo: {width: 58, alignItems: 'center'},
  field: {flex: 1, minWidth: 0, minHeight: ds.size.row, paddingHorizontal: ds.space.lg},
  group: {borderRadius: ds.radius.group, overflow: 'hidden', backgroundColor: colors.surface},
  row: {minHeight: ds.size.row, paddingHorizontal: ds.space.lg, paddingVertical: ds.space.sm, flexDirection: 'row', alignItems: 'center', gap: ds.space.md},
  kind: {minHeight: 64, gap: ds.space.lg},
  chosen: {flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: ds.space.sm},
  value: {flexShrink: 1, textAlign: 'right', color: colors.muted, fontVariant: ['tabular-nums']},
  actions: {gap: ds.space.sm, paddingTop: ds.space.xxs},
  waiting: {opacity: 0.4},
  list: {flexGrow: 0, flexShrink: 1},
  pickerList: {flex: 1},
  optionLabel: {flex: 1, minWidth: 0},
  nothing: {color: colors.muted, textAlign: 'center'},
  number: {color: colors.muted, fontVariant: ['tabular-nums']},
  picker: {gap: pickerGap, paddingBottom: ds.space.sm},
  pickerRow: {gap: pickerGap},
  pickerCard: {width: '100%', borderRadius: ds.radius.artTiny},
  check: {position: 'absolute', right: 5, bottom: 5},
});

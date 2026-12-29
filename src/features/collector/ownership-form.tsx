import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { drawerEase, easeOut, Touch } from '@/components/collector-motion';
import { ActionButton, Icon, IconButton, Sheet, sheetPadding } from '@/components/collector-ui';
import { RollingNumber } from '@/components/motion-text';
import { SheetHeader } from '@/components/sheet-header';
import { colors, ds, type } from '@/design';
import { variantLabels, variants, type Card, type Condition, type Variant } from '@/features/collection/data';
import { useOwnership, type OwnedEntry, type TakenEntry } from '@/features/collection/ownership';
import { today } from '@/features/collection/purchase-day';

import { VariantArtwork } from './card-foil';
import { ConditionPicker } from './condition-picker';
import { OwnedCopies, type CopyRowItem, type TakenCopies } from './owned-copies';
import { PurchaseDayRow } from './purchase-day-row';

const maxQuantity = 99;
const addedMs = 280;
const pickGap = 18;
const tightPickGap = 9;
const ringSpace = 5.5;

/** The double tap of a success. Android has its own since version 11, the plain motor feels rough there. */
function vibrateHappily() {
  const done = Platform.OS === 'android' && Platform.Version >= 30
    ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm)
    : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  // A phone that can't vibrate must not look like a failed save.
  done.catch(() => undefined);
}

function parsePrice(value: string) {
  const normalized = value.replace(/\s/g, '').replace(',', '.');
  if (normalized.length === 0) return undefined;
  if (!/^\d+(?:\.\d{0,2})?$/.test(normalized)) return NaN;
  const [koruny, decimals = ''] = normalized.split('.');
  return Number(koruny) * 100 + Number(decimals.padEnd(2, '0'));
}

function priceText(halere?: number) {
  if (halere === undefined) return '';
  return halere % 100 ? (halere / 100).toFixed(2).replace('.', ',') : String(halere / 100);
}

type Step = {name: 'copies'} | {name: 'form'; /** Copies to edit. Without it the form adds new ones. */ entry?: OwnedEntry};
type CopyPanelProps = {
  card: Card;
  copies: readonly OwnedEntry[];
  /** What the panel opens with. A form opened from the copies returns to them. */
  start: 'copies' | 'form';
  visible: boolean;
  onClose: () => void;
  onDismissed: () => void;
  /** Copies added by a panel that opened straight with the form. */
  onAdded: (entry: OwnedEntry, count: number) => void;
};

/** Owned copies of a card and the form that adds or edits them. Unmount it in onDismissed, so the next opening starts from defaults. */
export function CopyPanel({card, copies, start, visible, onClose, onDismissed, onAdded}: CopyPanelProps) {
  const [step, setStep] = useState<Step>(() => start === 'form' ? {name: 'form'} : {name: 'copies'});
  const [saving, setSaving] = useState(false);
  const [order] = useState(() => copies.map(({id}) => id));
  // Copies taken away keep a row until the panel closes, so nothing moves and Undo stays at hand.
  const [taken, setTaken] = useState<readonly TakenCopies[]>([]);
  const takenCount = useRef(0);
  const reduced = useReducedMotion();
  const [switched, setSwitched] = useState(false);
  const switching = useRef(false);
  const currentHeight = useSharedValue(0);
  const height = useSharedValue(-1);
  // At rest the height is natural, so the keyboard can still shrink the panel.
  const frame = useAnimatedStyle(() => ({height: height.get() < 0 ? 'auto' : height.get()}));

  /** Runs a change that makes the content higher or lower, the panel then follows without a jump. */
  function morph(change: () => void) {
    if (reduced) {
      change();
      return;
    }
    switching.current = true;
    // Holds the height first, the new content must not be drawn at its own size for a frame.
    scheduleOnUI(() => {
      'worklet';
      height.set(currentHeight.get());
      scheduleOnRN(change);
    });
  }

  function go(next: Step) {
    Keyboard.dismiss();
    setSwitched(true);
    morph(() => setStep(next));
  }

  function settle(natural: number) {
    if (!switching.current) return;
    switching.current = false;
    height.set(withTiming(natural, {duration: ds.motion.resize, easing: drawerEase}, (finished) => {
      if (finished) height.set(-1);
    }));
  }

  /** Keeps a row for copies taken away and returns its key. */
  function keepTaken(copiesTaken: Omit<TakenCopies, 'key'>) {
    takenCount.current += 1;
    const key = `taken-${takenCount.current}`;
    setTaken((current) => [...current, {...copiesTaken, key}]);
    return key;
  }

  function changeTaken(key: string, change?: Partial<TakenCopies>) {
    setTaken((current) => current.flatMap((item) => item.key !== key ? [item] : change ? [{...item, ...change}] : []));
  }

  const back = start === 'copies' && step.name === 'form' ? () => { if (!saving) go({name: 'copies'}); } : undefined;
  const known = [...new Set([...order, ...copies.map(({id}) => id), ...taken.map(({entry}) => entry.id)])];
  const rows = known.flatMap((id): CopyRowItem[] => {
    const gone = taken.filter(({entry}) => entry.id === id);
    const owned = gone.some(({saving: covered}) => covered) ? undefined : copies.find((copy) => copy.id === id);
    // A group that is gone completely changes in its place, a part of it gets a row below.
    const whole = owned ? undefined : gone.findLast((item) => item.whole);
    return [
      ...(owned ? [{key: id, entry: owned}] : whole ? [{key: id, entry: whole.entry, taken: whole}] : []),
      ...gone.filter((item) => item !== whole).map((item) => ({key: item.key, entry: item.entry, taken: item})),
    ];
  });

  return (
    <Sheet visible={visible} onClose={onClose} onBack={back} onDismissed={onDismissed} dismissible={!saving} mirrored>
      <Animated.View onLayout={({nativeEvent}) => currentHeight.set(nativeEvent.layout.height)} style={[styles.frame, frame]}>
        {step.name === 'copies'
          ? <CopiesStep key="copies" card={card} rows={rows} fade={switched} onTake={keepTaken} onTakenChange={changeTaken} onNatural={settle} onClose={onClose}
              onForm={(entry) => go({name: 'form', entry})} />
          : <CopyForm key={step.entry?.id ?? 'new'} card={card} entry={step.entry} saving={saving} fade={switched} onSavingChange={setSaving}
              onNatural={settle} onClose={onClose} onBack={back} closesAfterAdding={start === 'form'} onMorph={morph} onDeleted={(deleted) => {
                keepTaken(deleted);
                go({name: 'copies'});
              }} onSaved={(added) => {
                if (start === 'copies') go({name: 'copies'});
                else {
                  // The button says it is done first, the form then closes the panel by itself.
                  if (added) onAdded(added.entry, added.count);
                }
              }} />}
      </Animated.View>
    </Sheet>
  );
}

/** Header, scrolling content and a button that stays in place. Reports the height it would like to have once everything is measured. */
function StepBody({title, fade, onClose, onBack, disabled, locked = disabled, scrollRef, footer, onNatural, children}: {
  title: string; /** The first step arrives with the panel itself. */ fade: boolean; onClose: () => void; onBack?: () => void; disabled?: boolean; /** Nothing in the content can be changed, without looking disabled. */ locked?: boolean; scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
  footer: ReactNode; onNatural: (height: number) => void; children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const sizes = useRef<{header?: number; content?: number; footer?: number}>({});
  function measured(part: 'header' | 'content' | 'footer', size: number) {
    sizes.current[part] = size;
    const {header, content, footer: button} = sizes.current;
    if (header !== undefined && content !== undefined && button !== undefined) onNatural(header + content + button);
  }

  return (
    <Animated.View entering={reduced || !fade ? undefined : FadeIn.duration(170).easing(easeOut)} style={styles.body}>
      <View onLayout={({nativeEvent}) => measured('header', nativeEvent.layout.height)} style={styles.headerSpace}>
        <SheetHeader title={title} onBack={onBack} onClose={onClose} disabled={disabled} />
      </View>
      <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} pointerEvents={locked ? 'none' : 'auto'}
        onContentSizeChange={(_width, size) => measured('content', size)} style={styles.scroll} contentContainerStyle={styles.rows}>
        {children}
      </ScrollView>
      <View onLayout={({nativeEvent}) => measured('footer', nativeEvent.layout.height)} style={styles.footer}>{footer}</View>
    </Animated.View>
  );
}

/** What is left to show about copies that were taken away, once it is saved. */
function takenCopies(entry: TakenEntry): Omit<TakenCopies, 'key'> {
  return {entry, whole: true};
}

function CopiesStep({card, rows, fade, onTake, onTakenChange, onNatural, onClose, onForm}: {
  card: Card; rows: readonly CopyRowItem[]; fade: boolean;
  onTake: (taken: Omit<TakenCopies, 'key'>) => string;
  /** Without a change the row goes away. */
  onTakenChange: (key: string, change?: Partial<TakenCopies>) => void;
  onNatural: (height: number) => void; onClose: () => void; onForm: (entry?: OwnedEntry) => void;
}) {
  const {removeEntryCopies, restoreEntry} = useOwnership();
  const [error, setError] = useState<string>();
  const restoring = useRef(new Set<string>());

  async function attempt(change: () => Promise<unknown>, failed?: () => void) {
    setError(undefined);
    try {
      await change();
    } catch (failure) {
      failed?.();
      setError(failure instanceof Error ? failure.message : 'Couldn’t update your copies. Try again.');
    }
  }

  function remove(entry: OwnedEntry) {
    const key = onTake({entry, whole: true, saving: true});
    void attempt(async () => {
      // The stored group may be newer than the row, Undo has to return exactly what was taken.
      const taken = await removeEntryCopies(entry.id, Number.MAX_SAFE_INTEGER);
      onTakenChange(key, taken && {...takenCopies(taken), saving: false});
    }, () => onTakenChange(key));
  }

  function undo({key, entry}: TakenCopies) {
    if (restoring.current.has(key)) return;
    restoring.current.add(key);
    void attempt(async () => {
      const restored = await restoreEntry(entry);
      // Copies that joined a group already on the list leave an empty row behind, others take its place.
      const joined = rows.some((row) => !row.taken && row.entry.id === restored.id);
      onTakenChange(key, joined ? {leaving: true} : undefined);
    }, () => restoring.current.delete(key));
  }

  return (
    <StepBody title="Your copies" fade={fade} onClose={onClose} onNatural={onNatural}
      footer={<ActionButton label={rows.some(({taken}) => !taken) ? 'Add another copy' : 'Add a copy'} onPress={() => onForm()} style={styles.save} />}>
      <OwnedCopies card={card} rows={rows}
        onEdit={(entry) => onForm(entry)} onRemove={remove} onUndo={undo} onGone={onTakenChange} />
      {error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
    </StepBody>
  );
}

function CopyForm({card, entry, saving, fade, onSavingChange, onNatural, onClose, onBack, closesAfterAdding, onSaved, onMorph, onDeleted}: {
  card: Card; entry?: OwnedEntry; saving: boolean; fade: boolean; onSavingChange: (saving: boolean) => void; onNatural: (height: number) => void;
  onClose: () => void; onBack?: () => void; closesAfterAdding: boolean; onSaved: (added?: {entry: OwnedEntry; count: number}) => void;
  onMorph: (change: () => void) => void; onDeleted: (taken: Omit<TakenCopies, 'key'>) => void;
}) {
  const finishes = variants.filter((option) => card.variants.includes(option) || option === entry?.variant);
  const [quantity, setQuantity] = useState(entry?.quantity ?? 1);
  const most = Math.max(maxQuantity, entry?.quantity ?? 0);
  const [condition, setCondition] = useState<Condition>(entry?.condition ?? 'Near Mint');
  // The common finish comes first, Normal or else Holofoil.
  const [variant, setVariant] = useState<Variant>(entry?.variant ?? finishes[0]);
  // One price for all copies is the first one. With each copy on its own, every copy has its place here.
  const [prices, setPrices] = useState<readonly string[]>(() => [priceText(entry?.purchasePriceHalere)]);
  const [each, setEach] = useState(false);
  const apart = each && quantity > 1;
  const [purchasedOn, setPurchasedOn] = useState(() => entry ? entry.purchasedOn : today());
  const [calendar, setCalendar] = useState(false);
  const [error, setError] = useState<string>();
  const busy = useRef(false);
  const [added, setAdded] = useState(false);
  const reduced = useReducedMotion();
  const {addEntry, updateEntry, removeEntryCopies} = useOwnership();
  const {scroll, reveal: revealPrice} = useScrollAboveKeyboard();

  // Leaves time to read what the button turned into.
  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(onClose, addedMs);
    return () => clearTimeout(timer);
  }, [added, onClose]);

  function close() {
    if (busy.current) return;
    Keyboard.dismiss();
    onClose();
  }

  async function save() {
    if (busy.current || added) return;
    const paid = Array.from({length: quantity}, (_, index) => parsePrice(prices[apart ? index : 0] ?? ''));
    const wrong = paid.findIndex((halere) => halere !== undefined && !Number.isSafeInteger(halere));
    if (wrong >= 0) {
      setError(`Enter a price like 74 or 74,50${apart ? ` for copy ${wrong + 1}` : ''}.`);
      return;
    }
    busy.current = true;
    onSavingChange(true);
    setError(undefined);
    try {
      if (entry) {
        await updateEntry(entry.id, {condition, variant, purchasedOn}, paid);
        Keyboard.dismiss();
        onSaved();
      } else {
        const saved = await addEntry({cardId: card.id, quantity, condition, variant, purchasePriceHalere: paid[0], purchasedOn});
        Keyboard.dismiss();
        vibrateHappily();
        if (closesAfterAdding) setAdded(true);
        onSaved({entry: saved, count: quantity});
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Couldn’t save your copy. Try again.');
    } finally {
      onSavingChange(false);
      busy.current = false;
    }
  }

  async function remove(owned: OwnedEntry) {
    if (busy.current) return;
    busy.current = true;
    onSavingChange(true);
    setError(undefined);
    try {
      const taken = await removeEntryCopies(owned.id, Number.MAX_SAFE_INTEGER);
      if (!taken) throw new Error('This copy is no longer in your collection.');
      onDeleted(takenCopies(taken));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Couldn’t delete your copy. Try again.');
    } finally {
      onSavingChange(false);
      busy.current = false;
    }
  }

  function changeQuantity(delta: -1 | 1) {
    const change = () => setQuantity((value) => Math.min(most, Math.max(1, value + delta)));
    // Only an edited group has rows that come and go with its copies.
    if (entry && (each || Math.min(quantity, quantity + delta) === 1)) onMorph(change);
    else change();
  }

  function changePrice(index: number, value: string) {
    setPrices((current) => Array.from({length: Math.max(current.length, index + 1)}, (_, place) => place === index ? value : current[place] ?? ''));
    setError(undefined);
  }

  function changeEach() {
    Keyboard.dismiss();
    onMorph(() => {
      if (!each) setPrices(([first]) => Array.from({length: quantity}, () => first));
      setEach(!each);
      setError(undefined);
    });
  }

  // Once the panel has grown, a short phone still has to scroll down to the whole calendar.
  useEffect(() => {
    if (!calendar) return;
    const timer = setTimeout(() => scroll.current?.scrollToEnd({animated: true}), ds.motion.resize + 60);
    return () => clearTimeout(timer);
  }, [calendar, scroll]);

  function showCalendar(open: boolean, day = purchasedOn) {
    Keyboard.dismiss();
    onMorph(() => {
      setPurchasedOn(day);
      setCalendar(open);
    });
  }

  // Adding takes a blink, a dimmed button in between would only flash.
  const waiting = saving && entry !== undefined;
  const label = waiting ? 'Saving…' : entry ? 'Save changes' : quantity > 1 ? `Add ${quantity} copies` : 'Add to collection';

  return (
    <StepBody title={entry ? 'Edit copy' : 'Add a copy'} fade={fade} onClose={close} onBack={onBack} disabled={waiting} locked={saving || added} scrollRef={scroll} onNatural={onNatural}
      footer={<View>
        <ActionButton label={label} disabled={waiting} onPress={() => { void save(); }} style={styles.save} />
        {added && <Animated.View pointerEvents="none" entering={reduced ? undefined : FadeIn.duration(ds.motion.state).easing(easeOut)} style={StyleSheet.absoluteFill}>
          <ActionButton icon="check" label={quantity > 1 ? `${quantity} copies added` : 'Added'} onPress={() => undefined} style={styles.save} />
        </Animated.View>}
      </View>}>
      {finishes.length > 1 && <VariantPicker card={card} finishes={finishes} value={variant} onChange={setVariant} />}
      <ConditionPicker value={condition} onChange={setCondition} />
      <View style={[styles.row, styles.stepperRow]}>
        <Text style={[type.secondary, styles.label]}>Quantity</Text>
        <IconButton name="minus" label="One less" iconSize={ds.icon.lg} disabled={quantity <= 1} iconColor={quantity <= 1 ? colors.soft : undefined}
          onPress={() => changeQuantity(-1)} style={styles.step} />
        <View accessibilityLiveRegion="polite" style={styles.quantity}><RollingNumber value={quantity} style={styles.quantityText} /></View>
        <IconButton name="plus" label="One more" iconSize={ds.icon.lg} disabled={quantity >= most} iconColor={quantity >= most ? colors.soft : undefined}
          onPress={() => changeQuantity(1)} style={styles.step} />
      </View>
      {apart ? Array.from({length: quantity}, (_, index) => <PriceRow key={index} label={`Copy ${index + 1}`}
        spoken={`Price paid for copy ${index + 1} in Czech koruna, optional`} value={prices[index] ?? ''}
        onReveal={revealPrice} onChange={(value) => changePrice(index, value)} />)
        : <PriceRow label={quantity > 1 ? 'Price paid each' : 'Price paid'} spoken="Price paid for each copy in Czech koruna, optional"
          value={prices[0]} onReveal={revealPrice} onChange={(value) => changePrice(0, value)} />}
      {entry && quantity > 1 && <Touch accessibilityRole="button" onPress={changeEach} style={styles.each}>
        <Text style={type.row}>{each ? 'Same price for all' : 'Different price for each'}</Text>
      </Touch>}
      <PurchaseDayRow value={purchasedOn} open={calendar} onToggle={() => showCalendar(!calendar)} onChange={(day) => showCalendar(false, day)} />
      {error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}
        onLayout={() => scroll.current?.scrollToEnd({animated: true})}>{error}</Text>}
      {entry && <ActionButton danger label={entry.quantity > 1 ? `Delete all ${entry.quantity}` : 'Delete copy'} onPress={() => { void remove(entry); }} />}
    </StepBody>
  );
}

/** Keeps the price being written above the keyboard. A focused row says where it is. */
function useScrollAboveKeyboard() {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const place = useRef(0);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => {
      scroll.current?.scrollTo({y: Math.max(0, place.current - 70), animated: true});
    });
    return () => shown.remove();
  }, []);
  function reveal(y: number) {
    place.current = y;
    if (Keyboard.isVisible()) scroll.current?.scrollTo({y: Math.max(0, y - 70), animated: true});
  }
  return {scroll, reveal};
}

function PriceRow({label, spoken, value, onReveal, onChange}: {
  label: string; spoken: string; value: string; onReveal: (y: number) => void; onChange: (value: string) => void;
}) {
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const top = useRef(0);
  return (
    <Pressable accessible={false} onLayout={({nativeEvent}) => { top.current = nativeEvent.layout.y; }}
      onPress={() => input.current?.focus()} style={styles.row}>
      <Text style={[type.secondary, styles.label]}>{label}</Text>
      <TextInput ref={input} accessibilityLabel={spoken} placeholder="Optional" placeholderTextColor={colors.muted}
        value={value} onChangeText={onChange} onFocus={() => onReveal(top.current)}
        keyboardType="decimal-pad" maxLength={12} autoComplete="off" style={styles.price} />
      {value.length > 0 && <Text style={type.row}>Kč</Text>}
    </Pressable>
  );
}

function VariantPicker({card, finishes, value, onChange}: {
  card: Card; finishes: readonly Variant[]; value: Variant; onChange: (variant: Variant) => void;
}) {
  const {width} = useWindowDimensions();
  const gap = finishes.length > 3 ? tightPickGap : pickGap;
  const room = (width - sheetPadding * 2 - gap * (finishes.length - 1)) / finishes.length;
  const picture = Math.min(85, Math.floor(room - ringSpace * 2));
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Variant" style={[styles.picks, {gap}]}>
      {finishes.map((variant) => <VariantPick key={variant} card={card} variant={variant} picture={picture}
        selected={value === variant} onPress={() => onChange(variant)} />)}
    </View>
  );
}

function VariantPick({card, variant, picture, selected, onPress}: {
  card: Card; variant: Variant; picture: number; selected: boolean; onPress: () => void;
}) {
  const chosen = useSharedValue(selected ? 1 : 0);
  useEffect(() => { chosen.set(withTiming(selected ? 1 : 0, {duration: ds.motion.state, easing: easeOut})); }, [chosen, selected]);
  const mark = useAnimatedStyle(() => ({opacity: chosen.get()}));
  return (
    <Touch accessibilityRole="radio" accessibilityLabel={variantLabels[variant]} accessibilityState={{checked: selected}} aria-checked={selected}
      onPress={onPress} style={[styles.pick, {width: picture + ringSpace * 2}]}>
      <View style={styles.ringSpace}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.ring, mark]} />
        <VariantArtwork card={card} variant={variant} width={picture} />
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.pickLabel}>{variantLabels[variant]}</Text>
      <View style={styles.circle}>
        <Animated.View style={[styles.circleFill, mark]}><Icon name="check" size={ds.icon.xs} color={colors.background} /></Animated.View>
      </View>
    </Touch>
  );
}

const styles = StyleSheet.create({
  // Reaches the sides of the sheet, a sliding row is cut by them and not by the margin.
  frame: {flexShrink: 1, overflow: 'hidden', marginHorizontal: -sheetPadding},
  body: {flexShrink: 1},
  scroll: {flexGrow: 0, flexShrink: 1},
  footer: {paddingHorizontal: sheetPadding},
  headerSpace: {paddingHorizontal: sheetPadding, paddingBottom: ds.space.md},
  rows: {gap: ds.space.sm, paddingBottom: ds.space.sm, paddingHorizontal: sheetPadding},
  row: {minHeight: ds.size.row, borderRadius: ds.radius.group, paddingHorizontal: ds.space.lg, flexDirection: 'row', alignItems: 'center', gap: ds.space.xs, backgroundColor: colors.surface},
  label: {flex: 1, color: colors.muted},
  stepperRow: {paddingRight: 0, gap: 0},
  step: {backgroundColor: 'transparent'},
  quantity: {minWidth: 26, alignItems: 'center'},
  quantityText: {...ds.font.count, color: colors.ink, fontVariant: ['tabular-nums']},
  price: {
    ...ds.inputStrong, width: 118, minHeight: ds.size.touch, paddingVertical: 0, paddingHorizontal: 0, textAlign: 'right',
    color: colors.ink,
  },
  each: {minHeight: ds.size.touch, justifyContent: 'center', paddingHorizontal: ds.space.lg},
  error: {...ds.font.meta, color: colors.negative, marginHorizontal: ds.space.xxs},
  save: {marginTop: ds.space.sm, marginBottom: ds.space.sm},
  picks: {flexDirection: 'row', justifyContent: 'center', marginBottom: ds.space.md},
  pick: {alignItems: 'center'},
  ringSpace: {padding: ringSpace},
  ring: {borderWidth: 2.5, borderColor: colors.ink, borderRadius: ds.radius.artTiny + ringSpace},
  pickLabel: {...ds.font.metaStrong, marginTop: ds.space.xxs, color: colors.ink, textAlign: 'center'},
  circle: {width: 22, height: 22, borderRadius: ds.radius.full, marginTop: ds.space.sm, borderWidth: 2, borderColor: colors.soft},
  circleFill: {position: 'absolute', top: -2, left: -2, width: 22, height: 22, borderRadius: ds.radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink},
});

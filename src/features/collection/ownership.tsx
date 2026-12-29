import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { PropsWithChildren } from 'react';

import { useWishlist } from '@/features/collector/wishlist';

import { conditions, getCard, variants } from './data';
import type { Condition, Variant } from './data';
import { detailsOf, historyWrites, readHistory, recordChange, replaceChange, reversalOf, sameCopyDetails, startHistory } from './history';
import type { Change, CopyDetails, History } from './history';
import { isDay, today } from './purchase-day';

export type OwnedEntryInput = {
  cardId: string;
  quantity: number;
  condition: Condition;
  variant: Variant;
  purchasePriceHalere?: number;
  /** A day like 2026-12-29. */
  purchasedOn?: string;
};

export type OwnedEntry = OwnedEntryInput & { id: string; updatedAt?: number };
/** Copies taken away. The change they left in the history lets restoreEntry return exactly these. */
export type TakenEntry = OwnedEntry & { changeId?: string };

const storageKey = 'pokemon-collection/ownership/v1';
const sampleEntries: OwnedEntry[] = [
  { id: 'sample-nessa', cardId: 'nessa', quantity: 1, condition: 'Near Mint', variant: 'Holofoil' },
  { id: 'sample-iris', cardId: 'iris', quantity: 1, condition: 'Near Mint', variant: 'Holofoil' },
  { id: 'sample-ampharos', cardId: 'ampharos-090', quantity: 1, condition: 'Near Mint', variant: 'Holofoil', purchasePriceHalere: 8500 },
  { id: 'sample-goldeen', cardId: 'goldeen', quantity: 1, condition: 'Near Mint', variant: 'Holofoil' },
  { id: 'sample-spinarak', cardId: 'spinarak', quantity: 2, condition: 'Near Mint', variant: 'Normal' },
  { id: 'sample-seed-151', cardId: 'sv03.5-001', quantity: 1, condition: 'Lightly Played', variant: 'Normal' },
];

type OwnershipContextValue = {
  entries: readonly OwnedEntry[];
  loaded: boolean;
  error: string | null;
  retry: () => Promise<void>;
  /** Without a day the copies were bought today. */
  addEntry: (input: OwnedEntryInput) => Promise<OwnedEntry>;
  /** Edits a whole group. There is one price for every copy it should have, copies with different prices part into groups. */
  updateEntry: (id: string, details: Pick<OwnedEntryInput, 'condition' | 'variant' | 'purchasedOn'>, prices: readonly (number | undefined)[]) => Promise<void>;
  removeEntryCopies: (id: string, count: number) => Promise<TakenEntry | undefined>;
  /** Like removeEntryCopies, only the history knows they were sold and for how much each. */
  sellEntryCopies: (id: string, count: number, soldHalere?: number) => Promise<TakenEntry | undefined>;
  /** Undo of a removal or a sale. */
  restoreEntry: (entry: TakenEntry) => Promise<OwnedEntry>;
};

type HistoryContextValue = {
  /** Null while it loads, or when it can't be read. The collection works without it. */
  history: History | null;
  broken: boolean;
  /** Takes one change back, or makes it again. Everything that came after it stays. */
  setReverted: (id: string, reverted: boolean) => Promise<void>;
};

const OwnershipContext = createContext<OwnershipContextValue | null>(null);
const HistoryContext = createContext<HistoryContextValue | null>(null);

function isOwnedEntryInput(value: unknown): value is OwnedEntryInput {
  if (typeof value !== 'object' || value === null) return false;

  const entry = value as Partial<OwnedEntryInput>;
  const card = typeof entry.cardId === 'string' ? getCard(entry.cardId) : undefined;

  return (
    card !== undefined &&
    typeof entry.quantity === 'number' &&
    Number.isSafeInteger(entry.quantity) &&
    entry.quantity > 0 &&
    entry.condition !== undefined &&
    conditions.includes(entry.condition) &&
    entry.variant !== undefined &&
    variants.includes(entry.variant) &&
    (entry.purchasePriceHalere === undefined ||
      (Number.isSafeInteger(entry.purchasePriceHalere) && entry.purchasePriceHalere >= 0)) &&
    (entry.purchasedOn === undefined || isDay(entry.purchasedOn))
  );
}

function readEntries(json: string | null): OwnedEntry[] {
  if (json === null) return sampleEntries.filter(isOwnedEntryInput);

  const entries: unknown = JSON.parse(json);
  if (!Array.isArray(entries)) throw new Error('Invalid collection data');

  const ids = new Set<string>();
  return entries.map((entry: unknown) => {
    if (!isOwnedEntryInput(entry) || !('id' in entry) || typeof entry.id !== 'string' || ids.has(entry.id)) {
      throw new Error('Invalid collection entry');
    }
    ids.add(entry.id);
    return { ...entry, id: entry.id };
  });
}

function createEntryId(entries: readonly OwnedEntry[]) {
  const prefix = Date.now().toString(36);
  let suffix = 0;
  while (entries.some((entry) => entry.id === `${prefix}-${suffix}`)) suffix += 1;
  return `${prefix}-${suffix}`;
}

function addCopies(latest: readonly OwnedEntry[], input: OwnedEntryInput, previousId?: string) {
  const existing = latest.find((entry) => entry.id === previousId && sameCopyDetails(entry, input)) ??
    latest.find((entry) => sameCopyDetails(entry, input));
  const id = existing?.id ?? (previousId && !latest.some((entry) => entry.id === previousId) ? previousId : createEntryId(latest));
  const quantity = (existing?.quantity ?? 0) + input.quantity;
  if (!Number.isSafeInteger(quantity)) throw new Error('This group has too many copies.');
  const result = {...input, id, quantity, updatedAt: Date.now()};
  const next = existing ? latest.map((entry) => entry.id === id ? result : entry) : [...latest, result];
  return {next, result};
}

function groupCopies(copies: readonly CopyDetails[]) {
  const groups: (CopyDetails & {quantity: number})[] = [];
  for (const copy of copies) {
    const group = groups.find((item) => sameCopyDetails(item, copy));
    if (group) group.quantity += 1;
    else groups.push({...copy, quantity: 1});
  }
  return groups;
}

/** Swaps some copies for the same number of others, wherever they are grouped now. */
function swapCopies(latest: readonly OwnedEntry[], quantity: number, taken?: CopyDetails, given?: CopyDetails) {
  let missing = taken ? quantity : 0;
  let emptied: string | undefined;
  const rest = latest.flatMap((entry) => {
    if (!taken || missing === 0 || !sameCopyDetails(entry, taken)) return [entry];
    const count = Math.min(missing, entry.quantity);
    missing -= count;
    if (count < entry.quantity) return [{...entry, quantity: entry.quantity - count, updatedAt: Date.now()}];
    emptied = entry.id;
    return [];
  });
  if (missing > 0) throw new Error('These copies are no longer in your collection.');
  return given ? addCopies(rest, {...given, quantity}, emptied).next : rest;
}

const owns = (entries: readonly OwnedEntry[], cardId: string) => entries.some((entry) => entry.cardId === cardId);

type Update<T> = {
  next: readonly OwnedEntry[];
  result: T;
  /** What the update leaves in the history. */
  log?: (history: History) => History;
};

export function OwnershipProvider({ children }: PropsWithChildren) {
  const [entries, setEntries] = useState<readonly OwnedEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const currentEntries = useRef<readonly OwnedEntry[] | null>(null);
  const pending = useRef<Promise<void>>(Promise.resolve());
  const [history, setHistory] = useState<History | null>(null);
  const [broken, setBroken] = useState(false);
  const currentHistory = useRef<History | null>(null);
  const savedHistory = useRef<History | null>(null);
  const {take, placeOf, putBack} = useWishlist();

  const enqueue = useCallback(<T,>(operation: () => Promise<T>) => {
    const result = pending.current.then(operation);
    pending.current = result.then(() => undefined, () => undefined);
    return result;
  }, []);

  // A history that can't be read stays as it is on the phone and nothing is recorded over it.
  const openHistory = useCallback(async (latest: readonly OwnedEntry[]) => {
    if (currentHistory.current) return;
    try {
      const stored = await readHistory(AsyncStorage);
      savedHistory.current = stored;
      currentHistory.current = stored ?? startHistory(latest);
      setHistory(currentHistory.current);
      setBroken(false);
    } catch {
      setBroken(true);
    }
  }, []);

  const retry = useCallback(() => enqueue(async () => {
    setError(null);
    try {
      const restored = readEntries(await AsyncStorage.getItem(storageKey));
      currentEntries.current = restored;
      setEntries(restored);
      setLoaded(true);
      await openHistory(restored);
      // The very first copies are kept right away, the next change writes them again if this fails.
      if (currentHistory.current && !savedHistory.current) {
        const started = currentHistory.current;
        await AsyncStorage.multiSet(historyWrites(started, null)).then(() => { savedHistory.current = started; }, () => undefined);
      }
    } catch {
      setError('Couldn’t open your collection. Try again.');
    }
  }), [enqueue, openHistory]);

  useEffect(() => {
    void retry();
  }, [retry]);

  const updateEntries = useCallback(<T,>(change: (latest: readonly OwnedEntry[], history: History | null) => Update<T> | Promise<Update<T>>) => {
    return enqueue(async () => {
      const latest = currentEntries.current;
      if (latest === null) {
        throw new Error('Open your collection before making changes.');
      }

      await openHistory(latest);
      const known = currentHistory.current;
      const {next, result, log} = await change(latest, known);
      const logged = known && log ? log(known) : known;
      if (next === latest && logged === known) return result;
      try {
        // Both in one write, the collection and its history must never tell something different.
        await AsyncStorage.multiSet([[storageKey, JSON.stringify(next)], ...(logged ? historyWrites(logged, savedHistory.current) : [])]);
      } catch {
        throw new Error('Couldn’t save your collection. Try again.');
      }
      currentEntries.current = next;
      currentHistory.current = logged;
      savedHistory.current = logged;
      setEntries(next);
      setHistory(logged);
      return result;
    });
  }, [enqueue, openHistory]);

  async function addEntry(copies: OwnedEntryInput) {
    const input = {...copies, purchasedOn: copies.purchasedOn ?? today()};
    if (!isOwnedEntryInput(input)) throw new Error('Check the card details and quantity.');
    if (!getCard(input.cardId)?.variants.includes(input.variant)) throw new Error('This finish is unavailable for new copies.');

    let first = false;
    const saved = await updateEntries<OwnedEntry>(async (latest) => {
      first = !owns(latest, input.cardId);
      const wished = first ? await placeOf(input.cardId) : undefined;
      return {...addCopies(latest, input), log: (known) => recordChange(known, {kind: 'add', quantity: input.quantity, after: detailsOf(input), ...(wished && {wished})})};
    });
    // Only getting the card takes it off the wishlist, not one more copy.
    if (first) await take(input.cardId);
    return saved;
  }

  function updateEntry(id: string, details: Pick<OwnedEntryInput, 'condition' | 'variant' | 'purchasedOn'>, prices: readonly (number | undefined)[]) {
    return updateEntries<void>((latest) => {
      const existing = latest.find((entry) => entry.id === id);
      if (!existing) throw new Error('This copy is no longer in your collection.');
      if (existing.variant !== details.variant && !getCard(existing.cardId)?.variants.includes(details.variant)) {
        throw new Error('This finish is unavailable for new copies.');
      }
      const before = detailsOf(existing);
      const copies = prices.map((purchasePriceHalere) => detailsOf({cardId: existing.cardId, ...details, purchasePriceHalere}));
      if (copies.length === 0 || !copies.every((copy) => isOwnedEntryInput({...copy, quantity: 1}))) throw new Error('Check the card details and quantity.');
      if (copies.length === existing.quantity && copies.every((copy) => sameCopyDetails(copy, before))) return {next: latest, result: undefined};

      // Copies that stay as they were keep the group, otherwise the first ones take it over.
      const groups = groupCopies(copies).sort((a, b) => Number(sameCopyDetails(b, before)) - Number(sameCopyDetails(a, before)));
      let next: readonly OwnedEntry[] = latest.filter((entry) => entry.id !== id);
      for (const group of groups) next = addCopies(next, group, id).next;
      // Back to its place, an edit must not move the group to the end.
      const kept = next.find((entry) => entry.id === id);
      if (kept) {
        const others = next.filter((entry) => entry.id !== id);
        const place = latest.indexOf(existing);
        next = [...others.slice(0, place), kept, ...others.slice(place)];
      }

      return {next, result: undefined, log: (known) => {
        let logged = known;
        for (const {quantity, ...after} of groupCopies(copies.slice(0, existing.quantity))) {
          if (!sameCopyDetails(before, after)) logged = recordChange(logged, {kind: 'edit', quantity, before, after});
        }
        for (const {quantity, ...after} of groupCopies(copies.slice(existing.quantity))) logged = recordChange(logged, {kind: 'add', quantity, after});
        const fewer = existing.quantity - copies.length;
        return fewer > 0 ? recordChange(logged, {kind: 'remove', quantity: fewer, before}) : logged;
      }};
    });
  }

  function takeEntryCopies(id: string, count: number, how: Pick<Change, 'kind' | 'soldHalere'>) {
    let changeId: string | undefined;
    return updateEntries<OwnedEntry | undefined>((latest) => {
      const result = latest.find((entry) => entry.id === id);
      if (!result) return {next: latest, result};
      const next = result.quantity <= count ? latest.filter((entry) => entry.id !== result.id) : latest.map((entry) =>
        entry.id === result.id ? {...entry, quantity: entry.quantity - count, updatedAt: Date.now()} : entry);
      return {next, result, log: (known) => {
        const logged = recordChange(known, {...how, quantity: Math.min(count, result.quantity), before: detailsOf(result)});
        changeId = logged.changes.at(-1)?.id;
        return logged;
      }};
    }).then((taken): TakenEntry | undefined => taken && changeId ? {...taken, changeId} : taken);
  }

  function removeEntryCopies(id: string, count: number) {
    return takeEntryCopies(id, count, {kind: 'remove'});
  }

  function sellEntryCopies(id: string, count: number, soldHalere?: number) {
    return takeEntryCopies(id, count, {kind: 'sell', ...(soldHalere !== undefined && {soldHalere})});
  }

  function restoreEntry({changeId, ...entry}: TakenEntry) {
    return updateEntries<OwnedEntry>((latest, known) => {
      const taken = known?.changes.findLast((change) => changeId ? change.id === changeId
        : !change.reverted && !change.step && (change.kind === 'remove' || change.kind === 'sell') &&
          change.quantity === entry.quantity && change.before !== undefined && sameCopyDetails(change.before, entry));
      if (taken?.reverted) return {next: latest, result: entry};
      const quantity = taken?.quantity ?? entry.quantity;
      return {
        ...addCopies(latest, {...entry, quantity}, entry.id),
        log: (history) => taken ? replaceChange(history, {...taken, reverted: true})
          : recordChange(history, {kind: 'add', quantity, after: detailsOf(entry)}),
      };
    });
  }

  const setReverted = useCallback(async (id: string, reverted: boolean) => {
    let updateWishlist: (() => Promise<void>) | undefined;
    await updateEntries<void>(async (latest, known) => {
      const change = known?.changes.find((item) => item.id === id);
      // A second tap finds the work already done.
      if (!change || (change.reverted ?? false) === reverted) return {next: latest, result: undefined};
      const {taken, given} = reversalOf(change);
      const next = swapCopies(latest, change.quantity, taken, given);
      const {reverted: _before, ...changed} = change;
      const {after, wished} = change;
      if (change.kind === 'add' && after) {
        if (reverted && wished && !owns(next, after.cardId)) updateWishlist = () => putBack(after.cardId, wished);
        if (!reverted && !owns(latest, after.cardId)) {
          changed.wished = await placeOf(after.cardId);
          updateWishlist = () => take(after.cardId);
        }
      }
      return {next, result: undefined, log: (history) => replaceChange(history, reverted ? {...changed, reverted} : changed)};
    });
    await updateWishlist?.();
  }, [placeOf, putBack, take, updateEntries]);

  const historyValue = useMemo(() => ({history, broken, setReverted}), [broken, history, setReverted]);

  return (
    <OwnershipContext.Provider value={{ entries, loaded, error, retry, addEntry, updateEntry, removeEntryCopies, sellEntryCopies, restoreEntry }}>
      <HistoryContext.Provider value={historyValue}>{children}</HistoryContext.Provider>
    </OwnershipContext.Provider>
  );
}

export function useOwnership() {
  const ownership = useContext(OwnershipContext);
  if (ownership === null) throw new Error('useOwnership requires an OwnershipProvider');
  return ownership;
}

/** Every change of the collection. Apart from useOwnership, so only the pages that show it follow it. */
export function useHistory() {
  const history = useContext(HistoryContext);
  if (history === null) throw new Error('useHistory requires an OwnershipProvider');
  return history;
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

export const wishlistKey = 'collector.wishlist.v1';
export const trackingKey = 'collector.tracking.v1';

function parseIds(value: string | null): string[] {
  const ids: unknown = value === null ? [] : JSON.parse(value);
  if (!Array.isArray(ids) || !ids.every((id) => typeof id === 'string')) throw new Error('Invalid saved list.');
  return ids;
}

const isTracked = (id: string) => /^(set|artist|pokemon):/.test(id);

let moving: Promise<void> | undefined;

/** Sets, artists and Pokémon used to be saved among the wished cards. Tracking is written first, so a move
    cut short leaves them in both places and the next start finishes it without losing or doubling any. */
function moveTracked() {
  moving ??= (async () => {
    const stored = await AsyncStorage.getItem(wishlistKey);
    let wishlist: string[];
    try {
      wishlist = parseIds(stored);
    } catch {
      return; // The wishlist reports its own broken data, tracking must not fail with it.
    }
    const moved = wishlist.filter(isTracked);
    if (moved.length === 0) return;
    const tracking = parseIds(await AsyncStorage.getItem(trackingKey));
    await AsyncStorage.setItem(trackingKey, JSON.stringify([...new Set([...tracking, ...moved])]));
    await AsyncStorage.setItem(wishlistKey, JSON.stringify(wishlist.filter((id) => !isTracked(id))));
  })().catch((error: unknown) => {
    moving = undefined;
    throw error;
  });
  return moving;
}

/** Puts an item back to its place in `order`, or to the end when it was never there. */
function inserted(ids: readonly string[], id: string, order?: readonly string[]) {
  if (ids.includes(id)) return [...ids];
  const place = order?.indexOf(id) ?? -1;
  if (!order || place < 0) return [...ids, id];
  const before = new Set(order.slice(0, place));
  const at = ids.reduce((last, item, index) => before.has(item) ? index + 1 : last, 0);
  return [...ids.slice(0, at), id, ...ids.slice(at)];
}

/** Where an item was: its position and the items right before it, the nearest first. */
export type SavedPlace = {index: number; after: readonly string[]};

function placeIn(ids: readonly string[], id: string): SavedPlace | undefined {
  const index = ids.indexOf(id);
  return index < 0 ? undefined : {index, after: ids.slice(Math.max(0, index - 20), index).reverse()};
}

function insertedAt(ids: readonly string[], id: string, {index, after}: SavedPlace) {
  const neighbour = after.find((item) => ids.includes(item));
  const at = neighbour === undefined ? Math.min(index, ids.length) : ids.indexOf(neighbour) + 1;
  return [...ids.slice(0, at), id, ...ids.slice(at)];
}

export type SavedIds = {
  ids: readonly string[];
  loaded: boolean;
  /** With `order`, an item saved again goes back to its place in that list instead of to the end. */
  toggle: (id: string, order?: readonly string[]) => void;
  /** Takes an item off, if it is there. */
  take: (id: string) => Promise<void>;
  placeOf: (id: string) => Promise<SavedPlace | undefined>;
  /** Returns an item taken off earlier to its place, unless it is there again. */
  putBack: (id: string, place: SavedPlace) => Promise<void>;
};

/** A list of ids kept on the phone. Changes show at once and are saved behind it. */
export function useSavedIds(key: string, unavailable: string): SavedIds {
  const [ids, setIds] = useState<readonly string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const current = useRef<readonly string[]>([]);
  const saved = useRef<readonly string[]>([]);
  const latest = useRef(0);
  const pending = useRef(Promise.resolve());
  const loading = useRef<Promise<void> | null>(null);

  const load = useCallback(() => {
    loading.current ??= moveTracked().then(() => AsyncStorage.getItem(key)).then((value) => {
      const stored = parseIds(value);
      current.current = stored;
      saved.current = stored;
      setIds(stored);
      setLoaded(true);
    }).catch((error: unknown) => {
      loading.current = null;
      throw error;
    });
    return loading.current;
  }, [key]);
  useEffect(() => { void load().catch(() => {}); }, [load]);

  // Only the last change in a row speaks up when saving fails.
  const apply = useCallback((next: readonly string[]) => {
    const change = ++latest.current;
    current.current = next;
    setIds(next);
    pending.current = pending.current.then(async () => {
      await AsyncStorage.setItem(key, JSON.stringify(next));
      saved.current = next;
    }).catch(() => {
      if (change !== latest.current) return;
      current.current = saved.current;
      setIds(saved.current);
      Alert.alert(unavailable, 'Your change could not be saved.');
    });
  }, [key, unavailable]);

  const toggle = useCallback((id: string, order?: readonly string[]) => {
    void load().then(() => {
      const list = current.current;
      apply(list.includes(id) ? list.filter((item) => item !== id) : inserted(list, id, order));
    }, () => Alert.alert(unavailable, 'Your change could not be saved.'));
  }, [apply, load, unavailable]);

  const take = useCallback(async (id: string) => {
    try {
      await load();
    } catch {
      return;
    }
    const list = current.current;
    if (list.includes(id)) apply(list.filter((item) => item !== id));
  }, [apply, load]);

  const placeOf = useCallback(async (id: string) => {
    try {
      await load();
    } catch {
      return undefined;
    }
    return placeIn(current.current, id);
  }, [load]);

  const putBack = useCallback(async (id: string, place: SavedPlace) => {
    try {
      await load();
    } catch {
      return;
    }
    const list = current.current;
    if (!list.includes(id)) apply(insertedAt(list, id, place));
  }, [apply, load]);

  return {ids, loaded, toggle, take, placeOf, putBack};
}

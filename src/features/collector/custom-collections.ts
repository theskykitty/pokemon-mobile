import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { catalogArtists, getArtist, getCardArtist, getCardPokemon, getPokemon, getPokemonCards, pokemonSpecies } from '@/features/collection/catalog-entities';
import { cards, catalogSets, type Card } from '@/features/collection/data';

export const ruleKeys = ['pokemon', 'rarity', 'set', 'artist'] as const;
export type RuleKey = (typeof ruleKeys)[number];
export const ruleLabels: Record<RuleKey, string> = {pokemon: 'Pokémon', rarity: 'Rarity', set: 'Set', artist: 'Artist'};
/** Any of the values of one key is enough, but every key that has some must fit. A key without values is left out. */
export type Rule = Partial<Record<RuleKey, readonly string[]>>;

/** A tab in Collection, always only of owned cards. Smart ones have a rule and fill themselves, manual ones list their cards. */
export type CustomCollection = {id: string; name: string; rule: Rule; cardIds: readonly string[]; icon?: string; /** One of collectionTints. */ tint?: string};

const storageKey = 'collector.collections.v1';
const initial: readonly CustomCollection[] = [{id: 'favorites', name: 'Favorites', rule: {}, cardIds: [], icon: 'heart-filled'}];

export function ruleValues(card: Card, key: RuleKey): readonly string[] {
  if (key === 'pokemon') return getCardPokemon(card).map(({id}) => String(id));
  if (key === 'rarity') return card.rarity && card.rarity !== 'None' ? [card.rarity] : [];
  if (key === 'set') return [card.setId];
  const artist = getCardArtist(card);
  return artist ? [artist.id] : [];
}

export function ruleValueLabel(key: RuleKey, value: string) {
  if (key === 'pokemon') return getPokemon(Number(value))?.name ?? value;
  if (key === 'set') return catalogSets.find(({id}) => id === value)?.name ?? value;
  if (key === 'artist') return getArtist(value)?.name ?? value;
  return value;
}

/** Everything in the catalog a rule can follow, so a smart collection can wait for its first card. */
export function catalogRuleValues(key: RuleKey): readonly string[] {
  if (key === 'pokemon') return pokemonSpecies.filter(({id}) => getPokemonCards(id).length > 0).map(({id}) => String(id));
  if (key === 'set') return catalogSets.map(({id}) => id);
  if (key === 'artist') return catalogArtists.map(({id}) => id);
  return [...new Set(cards.flatMap((card) => ruleValues(card, key)))];
}

export function hasRule(rule: Rule) {
  return ruleKeys.some((key) => rule[key] !== undefined);
}

/** Short enough for a tab: the first value of every key, with a count of the others. */
export function ruleName(rule: Rule) {
  return ruleKeys.flatMap((key) => {
    const values = rule[key];
    if (!values) return [];
    const label = ruleValueLabel(key, values[0]);
    return [values.length > 1 ? `${label} +${values.length - 1}` : label];
  }).join(', ');
}

export function isInCollection(card: Card, {rule, cardIds}: Pick<CustomCollection, 'rule' | 'cardIds'>) {
  if (!hasRule(rule)) return cardIds.includes(card.id);
  return ruleKeys.every((key) => {
    const wanted = rule[key];
    return wanted === undefined || ruleValues(card, key).some((value) => wanted.includes(value));
  });
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

function parse(stored: string | null): readonly CustomCollection[] {
  if (stored === null) return initial;
  const items: unknown = JSON.parse(stored);
  if (!Array.isArray(items)) throw new Error('Invalid collections.');
  return items.map((item: unknown) => {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.name !== 'string' || !isRecord(item.rule) || !Array.isArray(item.cardIds)) {
      throw new Error('Invalid collections.');
    }
    const rule: Rule = {};
    for (const key of ruleKeys) {
      const value = item.rule[key];
      // Rules were first saved with a single value.
      const values = (Array.isArray(value) ? value : [value]).filter((one): one is string => typeof one === 'string');
      if (values.length > 0) rule[key] = values;
    }
    // Favorites were first saved without an icon.
    const icon = typeof item.icon === 'string' ? item.icon : item.id === 'favorites' && !hasRule(rule) ? 'heart-filled' : undefined;
    const tint = typeof item.tint === 'string' ? item.tint : undefined;
    return {id: item.id, name: item.name, icon, tint, rule, cardIds: item.cardIds.filter((id): id is string => typeof id === 'string')};
  });
}

/** Custom collections kept on the phone. Changes show at once and are saved behind it. */
export function useCustomCollections() {
  const [collections, setCollections] = useState<readonly CustomCollection[]>([]);
  const [loaded, setLoaded] = useState(false);
  const current = useRef<readonly CustomCollection[]>([]);
  const saved = useRef<readonly CustomCollection[]>([]);
  const latest = useRef(0);
  const pending = useRef(Promise.resolve());

  useEffect(() => {
    let active = true;
    // Unreadable data stays untouched: without `loaded` nothing can be created over it.
    AsyncStorage.getItem(storageKey).then((stored) => {
      const next = parse(stored);
      if (!active) return;
      current.current = next;
      saved.current = next;
      setCollections(next);
      setLoaded(true);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const apply = useCallback((next: readonly CustomCollection[]) => {
    const change = ++latest.current;
    current.current = next;
    setCollections(next);
    pending.current = pending.current.then(async () => {
      await AsyncStorage.setItem(storageKey, JSON.stringify(next));
      saved.current = next;
    }).catch(() => {
      if (change !== latest.current) return;
      current.current = saved.current;
      setCollections(saved.current);
      Alert.alert('Collections unavailable', 'Your change could not be saved.');
    });
  }, []);

  /** Replaces the collection with the same id, or adds a new one to the end. */
  const save = useCallback((collection: CustomCollection) => {
    const list = current.current;
    apply(list.some(({id}) => id === collection.id)
      ? list.map((item) => item.id === collection.id ? collection : item) : [...list, collection]);
  }, [apply]);
  const remove = useCallback((id: string) => apply(current.current.filter((item) => item.id !== id)), [apply]);

  return {collections, loaded, save, remove};
}

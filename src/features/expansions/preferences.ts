import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { Alert } from 'react-native';

import type { Expansion, Goal } from './sets';

type Goals = Partial<Record<string, Goal>>;

const storageKey = 'pokemon-collection/expansions/v1';
const noGoals: Goals = {};
const listeners = new Set<() => void>();
let goals = noGoals;
let loading: Promise<void> | undefined;
let pending = Promise.resolve();

async function readGoals(): Promise<Goals> {
  const stored = await AsyncStorage.getItem(storageKey);
  const value = stored === null ? null : JSON.parse(stored) as {goals?: Goals} | null;
  return Object.fromEntries(Object.entries(value?.goals ?? {})
    .filter(([, goal]) => goal === 'Complete set' || goal === 'Master set'));
}

function show(next: Goals) {
  goals = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  loading ??= pending = pending.then(async () => show(await readGoals())).catch(() => { loading = undefined; });
  return () => { listeners.delete(listener); };
}

/** Completion goals of all sets. Shared, so a new goal changes the numbers everywhere at once. */
export function useExpansionGoals() {
  return useSyncExternalStore(subscribe, () => goals, () => noGoals);
}

export function goalFor(expansion: Expansion, chosen: Goals): Goal {
  return expansion.variants === undefined ? 'Complete set' : chosen[expansion.id] ?? 'Complete set';
}

export function setGoal(expansion: Expansion, goal: Goal) {
  pending = pending.then(async () => {
    const next = {...await readGoals(), [expansion.id]: goal};
    await AsyncStorage.setItem(storageKey, JSON.stringify({goals: next}));
    show(next);
  }).catch(() => Alert.alert('Expansion unavailable', 'Your change could not be saved.'));
}

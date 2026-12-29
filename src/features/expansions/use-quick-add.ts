import { Alert } from 'react-native';

import { variants, type Card, type Variant } from '@/features/collection/data';
import { useOwnership } from '@/features/collection/ownership';

import type { Goal } from './sets';

/** One a master set still misses, otherwise the most common one. */
export function variantToAdd(card: Card, goal: Goal, owned: ReadonlySet<Variant> | undefined): Variant {
  const options = variants.filter((variant) => card.variants.includes(variant));
  return (goal === 'Master set' ? options.find((variant) => !owned?.has(variant)) : undefined) ?? options[0];
}

/** Adds one Near Mint copy at once. */
export function useQuickAdd() {
  const {addEntry} = useOwnership();
  return (card: Card, variant: Variant) => {
    addEntry({cardId: card.id, quantity: 1, condition: 'Near Mint', variant}).catch(
      (error: unknown) => Alert.alert('Card not added', error instanceof Error ? error.message : 'Try again.'),
    );
  };
}

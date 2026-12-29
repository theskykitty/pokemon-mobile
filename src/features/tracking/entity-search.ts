import { useDeferredValue, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { FlatList, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

import { normalizeSearch } from '@/features/collector/search-index';

import { entities, type Entity, type EntityKind } from './entities';

/** Search by name within one list, Pokémon also by their number. Clearing it puts the list back where it was. */
export function useEntitySearch(kind: EntityKind, list: RefObject<FlatList<Entity> | null>) {
  const [query, setQuery] = useState('');
  // Typing stays quick, the list catches up.
  const wanted = useDeferredValue(normalizeSearch(query));
  const names = useMemo(() => entities[kind].map((entity) => ({entity, name: normalizeSearch(entity.name)})), [kind]);
  const rows = useMemo(() => wanted ? names.flatMap(({entity, name}) =>
    name.includes(wanted) || (entity.kind === 'pokemon' && String(entity.value.id) === wanted) ? [entity] : []) : entities[kind],
  [kind, names, wanted]);

  const offset = useRef(0);
  const before = useRef(0);
  const shown = useRef('');
  useLayoutEffect(() => {
    if (shown.current === wanted) return;
    if (!shown.current) before.current = offset.current;
    shown.current = wanted;
    list.current?.scrollToOffset({offset: wanted ? 0 : before.current, animated: false});
  }, [list, wanted]);

  return {
    rows, query, setQuery, narrowed: wanted.length > 0,
    onScroll: ({nativeEvent}: NativeSyntheticEvent<NativeScrollEvent>) => { offset.current = nativeEvent.contentOffset.y; },
  };
}

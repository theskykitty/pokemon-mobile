import { useFocusEffect, useRoute } from 'expo-router';
import { useNavigationState } from 'expo-router/react-navigation';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { FlatList, View, type FlatListProps, type ViewProps } from 'react-native';

/** The page on screen and the two before it stay loaded, older ones only remember where they were. */
const loadedPages = 3;
/** Pages you can see through. Everything else covers what is below it completely. */
const overlays: readonly string[] = ['card/[id]', 'search'];

type Memory = {read: (name: string) => unknown; write: (name: string, value: unknown) => void};
const PageMemory = createContext<Memory | null>(null);

function createMemory(): Memory {
  const values = new Map<string, unknown>();
  return {read: (name) => values.get(name), write: (name, value) => { values.set(name, value); }};
}

/** Lets go of a page buried deep in the history. It loads again two steps before it is back on screen. */
export function StackPage({children}: {children: ReactNode}) {
  const {key} = useRoute();
  const [memory] = useState(createMemory);
  const loaded = useNavigationState((state) => {
    const own = state.routes.findIndex((route) => route.key === key);
    if (own < 0 || state.index - own < loadedPages) return true;
    // A covering page stays while there are only cards above it, it still shows through them.
    return !overlays.includes(state.routes[own].name)
      && state.routes.slice(own + 1, state.index + 1).every(({name}) => overlays.includes(name));
  });
  useEffect(() => { if (!loaded) memory.write('returning', true); }, [loaded, memory]);
  return <PageMemory.Provider value={memory}>{loaded ? children : null}</PageMemory.Provider>;
}

/** True when the page was already open once, so it must not play its entrance again. */
export function useReturning() {
  const memory = useContext(PageMemory);
  const [returning] = useState(() => memory?.read('returning') === true);
  return returning;
}

/** useState that survives the page being let go. */
export function useKeptState<T>(name: string, initial: T) {
  const memory = useContext(PageMemory);
  const [value, setValue] = useState<T>(() => (memory?.read(name) as T | undefined) ?? initial);
  useEffect(() => { memory?.write(name, value); }, [memory, name, value]);
  return [value, setValue] as const;
}

/** Brings a page back to where it was scrolled. */
export function useKeptScroll(scrollTo: (offset: number) => void) {
  const memory = useContext(PageMemory);
  const [start] = useState(() => (memory?.read('scroll') as number | undefined) ?? 0);
  const pending = useRef(start);

  const save = useCallback((offset: number) => {
    if (pending.current === 0) memory?.write('scroll', Math.max(0, offset));
  }, [memory]);
  const restore = useCallback(() => {
    if (pending.current > 0) scrollTo(pending.current);
  }, [scrollTo]);
  const stop = useCallback(() => { pending.current = 0; }, []);

  // Once the page is on screen, it must not move on its own any more.
  useFocusEffect(useCallback(() => {
    if (pending.current === 0) return;
    restore();
    // On web a covered page has no size until it is shown.
    const frame = requestAnimationFrame(restore);
    const timer = setTimeout(stop, 400);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [restore, stop]));
  return {save, restore, stop};
}

type Rows = {first: number; height: number};
type RowProps = ViewProps & {index: number};
const RowMemory = createContext<(index: number, y: number) => void>(() => {});

function MeasuredRow({index, onLayout, children, style}: RowProps) {
  const measure = useContext(RowMemory);
  return <View style={style} onLayout={(event) => {
    onLayout?.(event);
    if (index < 2) measure(index, event.nativeEvent.layout.y);
  }}>{children}</View>;
}

/** A list of equally tall rows that comes back right where it was, without loading everything above it. */
export function KeptList<T>({listRef, ...props}: Omit<FlatListProps<T>, 'onScroll' | 'onScrollBeginDrag' | 'onContentSizeChange'> & {
  listRef: RefObject<FlatList<T> | null>;
}) {
  const memory = useContext(PageMemory);
  const {save, restore, stop} = useKeptScroll(useCallback((offset: number) => listRef.current?.scrollToOffset({offset, animated: false}), [listRef]));
  const [rows, setRows] = useState(() => memory?.read('rows') as Rows | undefined);
  const [startRow] = useState(() => {
    const scrolled = (memory?.read('scroll') as number | undefined) ?? 0;
    return rows && scrolled > rows.first ? Math.floor((scrolled - rows.first) / rows.height) : 0;
  });
  const first = useRef<number | null>(null);
  const measure = useCallback((index: number, y: number) => {
    if (index === 0) first.current = y;
    else if (first.current !== null && y > first.current) {
      const next = {first: first.current, height: y - first.current};
      memory?.write('rows', next);
      // Filters and the list view change the rows, a returned list has to follow.
      setRows((current) => current && (current.first !== next.first || current.height !== next.height) ? next : current);
    }
  }, [memory]);
  const known = startRow > 0 && rows ? {
    initialScrollIndex: startRow,
    getItemLayout: (_: unknown, index: number) => ({index, length: rows.height, offset: rows.first + index * rows.height}),
  } : undefined;
  return (
    <RowMemory.Provider value={measure}>
      <FlatList ref={listRef} {...props} {...known} CellRendererComponent={MeasuredRow} scrollEventThrottle={32}
        onScroll={({nativeEvent}) => save(nativeEvent.contentOffset.y)} onScrollBeginDrag={stop} onContentSizeChange={restore} />
    </RowMemory.Provider>
  );
}

/** The covering page seen behind this one. */
export function usePageBelow() {
  const {key} = useRoute();
  return useNavigationState((state) => {
    const own = state.routes.findIndex((route) => route.key === key);
    return state.routes.slice(0, Math.max(0, own)).findLast(({name}) => !overlays.includes(name))?.key;
  });
}

/** Whether this page was opened over the search, right on it or on another card there. */
export function useOverSearch() {
  const {key} = useRoute();
  const over = useNavigationState((state) => {
    const own = state.routes.findIndex((route) => route.key === key);
    const below = state.routes.slice(0, Math.max(0, own));
    const search = below.findLastIndex(({name}) => name === 'search');
    if (search < 0 || !below.slice(search).every(({name}) => overlays.includes(name))) return undefined;
    return search === own - 1 ? 'direct' as const : 'stacked' as const;
  });
  // What lies below never changes, only this page can go away.
  const [opened] = useState(over);
  return opened;
}

/** True while nothing but see-through pages lies on this one. */
export function useStillSeen() {
  const {key} = useRoute();
  return useNavigationState((state) => {
    const own = state.routes.findIndex((route) => route.key === key);
    return own >= 0 && state.routes.slice(own + 1, state.index + 1).every(({name}) => overlays.includes(name));
  });
}

/** The see-through page lying directly on this one, if any. */
export function useOverlayAbove() {
  const {key} = useRoute();
  return useNavigationState((state) => {
    const own = state.routes.findIndex((route) => route.key === key);
    const above = own < 0 || own >= state.index ? undefined : state.routes[own + 1];
    return above && overlays.includes(above.name) ? above.key : undefined;
  });
}

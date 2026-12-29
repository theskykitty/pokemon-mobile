import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';

const initialRecents: string[] = [];
const SearchHistory = createContext<{
  recents: string[];
  setRecents: Dispatch<SetStateAction<string[]>>;
}>({ recents: initialRecents, setRecents: () => {} });

export function SearchHistoryProvider({ children }: { children: ReactNode }) {
  const [recents, setRecents] = useState(initialRecents);
  return <SearchHistory.Provider value={{ recents, setRecents }}>{children}</SearchHistory.Provider>;
}

export function useRecents() {
  return useContext(SearchHistory);
}

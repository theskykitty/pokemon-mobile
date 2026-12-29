import { createContext, useContext, type ReactNode } from 'react';

import { trackingKey, useSavedIds, type SavedIds } from '@/features/collector/saved-ids';

const TrackingContext = createContext<SavedIds | null>(null);

/** Keys of tracked sets, artists and Pokémon. Nothing gets here on its own. */
export function TrackingProvider({children}: {children: ReactNode}) {
  const tracking = useSavedIds(trackingKey, 'Tracking unavailable');
  return <TrackingContext.Provider value={tracking}>{children}</TrackingContext.Provider>;
}

export function useTracking() {
  const tracking = useContext(TrackingContext);
  if (tracking === null) throw new Error('useTracking requires a TrackingProvider');
  return tracking;
}

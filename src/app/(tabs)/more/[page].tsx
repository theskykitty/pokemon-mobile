import { useLocalSearchParams } from 'expo-router';

import { TabPage } from '@/components/tab-entrance';
import { WishlistPage } from '@/features/collector/wishlist-shelf';
import { MorePage } from '@/features/more/MorePage';

export default function MoreRoute() {
  const { page } = useLocalSearchParams<{page: string}>();
  return page ? <TabPage key={page} path={`/more/${page}`}>{page === 'wishlist' ? <WishlistPage /> : <MorePage page={page} />}</TabPage> : null;
}

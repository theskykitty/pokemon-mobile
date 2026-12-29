import { TabPage } from '@/components/tab-entrance';
import { CollectionScreen } from '@/features/collector/browse';

export default function CollectionRoute() {
  return <TabPage path="/collection"><CollectionScreen /></TabPage>;
}

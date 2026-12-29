import { TabPage } from '@/components/tab-entrance';
import { TrackingScreen } from '@/features/tracking/TrackingScreen';

export default function TrackingRoute() {
  return <TabPage path="/tracking"><TrackingScreen /></TabPage>;
}

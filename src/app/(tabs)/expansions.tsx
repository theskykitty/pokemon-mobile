import { TabPage } from '@/components/tab-entrance';
import { ExpansionsScreen } from '@/features/expansions/ExpansionsScreen';

export default function ExpansionsRoute() {
  return <TabPage path="/expansions"><ExpansionsScreen /></TabPage>;
}

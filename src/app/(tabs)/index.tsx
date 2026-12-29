import { TabPage } from '@/components/tab-entrance';
import { PortfolioScreen } from '@/features/collector/portfolio';

export default function PortfolioRoute() {
  return <TabPage path="/"><PortfolioScreen /></TabPage>;
}

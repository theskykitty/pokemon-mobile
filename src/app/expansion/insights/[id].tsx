import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { PeekBackdropSource } from '@/components/collector-peek';
import { ActionButton } from '@/components/collector-ui';
import { StackPage } from '@/components/page-stack';
import { useSidePage } from '@/components/side-page';
import { PageEntrance } from '@/components/tab-entrance';
import { colors, ds, type } from '@/design';
import { SetInsights } from '@/features/expansions/SetInsights';
import { expansions } from '@/features/expansions/sets';

function closeInsights() {
  if (router.canGoBack()) router.back();
  else router.replace('/expansions');
}

export default function InsightsRoute() {
  return <StackPage><InsightsPage /></StackPage>;
}

function InsightsPage() {
  const {id} = useLocalSearchParams<{id: string}>();
  const expansion = expansions.find((set) => set.catalogId === id);
  const {close, slideStyle} = useSidePage(closeInsights);
  return (
    <PeekBackdropSource>
      <Animated.View style={[styles.page, slideStyle]}>
        <PageEntrance>
          {expansion ? <SetInsights expansion={expansion} onBack={close} /> : (
            <View style={styles.empty}>
              <Text style={type.title}>Expansion unavailable</Text>
              <ActionButton label="Go back" onPress={close} />
            </View>
          )}
        </PageEntrance>
      </Animated.View>
    </PeekBackdropSource>
  );
}

const styles = StyleSheet.create({
  page: {flex: 1, backgroundColor: colors.canvas},
  empty: {flex: 1, justifyContent: 'center', padding: ds.space.xl, gap: ds.space.md},
});

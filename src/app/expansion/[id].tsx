import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { PageEntrance } from '@/components/tab-entrance';
import { StackPage } from '@/components/page-stack';
import { useSidePage } from '@/components/side-page';

import { PeekBackdropSource } from '@/components/collector-peek';
import { ActionButton } from '@/components/collector-ui';
import { colors, ds, type } from '@/design';
import { ExpansionDetail } from '@/features/expansions/ExpansionDetail';
import { goalFor, useExpansionGoals } from '@/features/expansions/preferences';
import { expansions } from '@/features/expansions/sets';

function closeExpansion() {
  if (router.canGoBack()) router.back();
  else router.replace('/expansions');
}

export default function ExpansionRoute() {
  return <StackPage><ExpansionPage /></StackPage>;
}

function ExpansionPage() {
  const {id} = useLocalSearchParams<{id: string}>();
  const expansion = expansions.find((set) => set.catalogId === id);
  const goals = useExpansionGoals();
  const {close, slideStyle} = useSidePage(closeExpansion);

  return (
    <PeekBackdropSource>
      <Animated.View style={[styles.page, slideStyle]}>
        <PageEntrance>
        {expansion ? <ExpansionDetail key={expansion.id} expansion={expansion}
          goal={goalFor(expansion, goals)} onBack={close} /> : (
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

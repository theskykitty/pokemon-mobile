import { StyleSheet, Text, View } from 'react-native';

import { colors, ds, type } from '@/design';
import type { Card } from '@/features/collection/data';

export function CardRules({card}: {card: Card}) {
  const content = card.content;
  if (!content) return null;

  return (
    <View style={styles.rules}>
      {content.effect && <Text style={type.secondary}>{content.effect}</Text>}
      {content.abilities?.map((ability) => (
        <View key={ability.name} style={styles.rule}>
          <Text style={type.meta}>{ability.type ?? 'Ability'}</Text>
          <Text style={styles.name}>{ability.name}</Text>
          {ability.effect && <Text style={type.secondary}>{ability.effect}</Text>}
        </View>
      ))}
      {content.attacks?.map((attack) => (
        <View key={attack.name} style={styles.rule}>
          <View style={styles.attack}>
            <Text style={styles.name}>{attack.name}</Text>
            {attack.damage !== undefined && <Text style={styles.name}>{attack.damage}</Text>}
          </View>
          {(attack.cost?.length ?? 0) > 0 && <Text style={type.meta}>{attack.cost?.join(' · ')}</Text>}
          {attack.effect && <Text style={type.secondary}>{attack.effect}</Text>}
        </View>
      ))}
      {content.flavor && <Text style={type.meta}>{content.flavor}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  rules: { gap: ds.space.xl },
  rule: { gap: ds.space.xxs },
  attack: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: ds.space.md },
  name: { ...ds.font.row, color: colors.ink },
});

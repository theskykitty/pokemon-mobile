import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';

import { setTones } from '@/design';

/** A faint light in the colors of the set, falling from the top of its pages. It stays while the page scrolls over it. */
export function SetBackdrop({setId}: {setId: string}) {
  const tones = setTones[setId];
  if (!tones) return null;
  return <LinearGradient pointerEvents="none" colors={[`${tones.main}1A`, `${tones.glow}0D`, `${tones.glow}00`]} locations={[0, 0.38, 1]} style={styles.light} />;
}

const styles = StyleSheet.create({
  light: {position: 'absolute', top: 0, left: 0, right: 0, height: 400},
});

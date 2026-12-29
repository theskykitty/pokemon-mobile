import { StyleSheet, Text, View } from 'react-native';

import { ds, colors, type } from '@/design';

import { Touch } from './collector-motion';
import { Icon } from './collector-ui';

function RoundButton({icon, label, disabled, onPress}: {icon: string; label: string; disabled?: boolean; onPress: () => void}) {
  return (
    <Touch accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={styles.round}>
      <View style={[styles.fill, disabled && styles.disabled]}><Icon name={icon} size={ds.icon.sm} /></View>
    </Touch>
  );
}

/**
 * Top of every sheet: the title in the middle, back on the left, a close button or a short action on the right.
 * A step with a way back has no close button, the handle and the page behind still close the sheet.
 */
export function SheetHeader({title, onBack, onClose, action, onAction, disabled}: {
  title: string; onBack?: () => void; onClose?: () => void; action?: string; onAction?: () => void; disabled?: boolean;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.side}>{onBack && <RoundButton icon="back" label="Back" disabled={disabled} onPress={onBack} />}</View>
      <Text accessibilityRole="header" numberOfLines={1} style={[type.section, styles.title]}>{title}</Text>
      <View style={[styles.side, styles.end]}>
        {action ? <Touch accessibilityRole="button" hitSlop={8} disabled={disabled} onPress={onAction} style={styles.action}>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={type.section}>{action}</Text>
        </Touch> : onClose && !onBack && <RoundButton icon="close" label="Close" disabled={disabled} onPress={onClose} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {flexDirection: 'row', alignItems: 'center', minHeight: ds.size.touch},
  // Both sides are equally wide, so the title is really in the middle.
  side: {width: 52, alignItems: 'flex-start'},
  end: {alignItems: 'flex-end'},
  title: {flex: 1, textAlign: 'center'},
  // The circle sits on the margin, its touch area reaches past it.
  round: {width: ds.size.touch, height: ds.size.touch, alignItems: 'center', justifyContent: 'center', marginHorizontal: -6},
  fill: {width: 32, height: 32, borderRadius: ds.radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface},
  disabled: {opacity: 0.4},
  action: {minHeight: ds.size.touch, justifyContent: 'center'},
});

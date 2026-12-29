import { Image } from 'expo-image';
import { useCallback, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View,
  useWindowDimensions, type DimensionValue, type TextInputProps, type ViewStyle,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, ds, shadows } from '@/design';

import { DrawerHandle, Touch, usePanelEntrance } from './collector-motion';

/** Older imports of these still work, new code takes them from '@/design'. */
export { colors, shadows, type } from '@/design';

const icons: Record<string, number> = {
  search: require('@/assets/feather/search.svg'),
  portfolio: require('@/assets/feather/trending-up.svg'),
  'portfolio-active': require('@/assets/feather/trending-up-active.svg'),
  'collection-active': require('@/assets/feather/layers-active.svg'),
  'sets-active': require('@/assets/feather/grid-active.svg'),
  'arrow-up-right': require('@/assets/feather/arrow-up-right.svg'),
  'arrow-down-right': require('@/assets/feather/arrow-down-right.svg'),
  more: require('@/assets/feather/more-horizontal.svg'),
  plus: require('@/assets/feather/plus.svg'),
  'edit-2': require('@/assets/feather/edit-2.svg'),
  'trash-2': require('@/assets/feather/trash-2.svg'),
  filter: require('@/assets/feather/sliders.svg'),
  info: require('@/assets/feather/info.svg'),
  grid: require('@/assets/feather/grid.svg'),
  collection: require('@/assets/feather/layers.svg'),
  sets: require('@/assets/feather/grid.svg'),
  "more-tab": require('@/assets/feather/more-horizontal.svg'),
  close: require('@/assets/feather/x.svg'),
  scan: require('@/assets/feather/maximize.svg'),
  minus: require('@/assets/feather/minus.svg'),
  back: require('@/assets/feather/chevron-left.svg'),
  heart: require('@/assets/feather/heart.svg'),
  expand: require('@/assets/feather/maximize.svg'),
  "chevron-right": require('@/assets/feather/chevron-right.svg'),
  "chevron-down": require('@/assets/feather/chevron-down.svg'),
  list: require('@/assets/feather/list.svg'),
  check: require('@/assets/feather/check.svg'),
  settings: require('@/assets/feather/settings.svg'),
  "heart-filled": require('@/assets/feather/heart-filled.svg'),
  user: require('@/assets/feather/user.svg'),
  "pen-tool": require('@/assets/feather/pen-tool.svg'),
  folder: require('@/assets/feather/folder.svg'),
  "external-link": require('@/assets/feather/external-link.svg'),
  target: require('@/assets/feather/target.svg'),
  "log-out": require('@/assets/feather/log-out.svg'),
  "book-open": require('@/assets/feather/book-open.svg'),
  bell: require('@/assets/feather/bell.svg'),
  zap: require('@/assets/feather/zap.svg'),
  star: require('@/assets/feather/star.svg'),
  hash: require('@/assets/feather/hash.svg'),
  feather: require('@/assets/feather/feather.svg'),
  calendar: require('@/assets/feather/calendar.svg'),
  users: require('@/assets/feather/users.svg'),
  shield: require('@/assets/feather/shield.svg'),
  activity: require('@/assets/feather/activity.svg'),
  tag: require('@/assets/feather/tag.svg'),
  'bar-chart-2': require('@/assets/feather/bar-chart-2.svg'),
  'map-pin': require('@/assets/feather/map-pin.svg'),
};

export function Icon({ name, size = ds.icon.xxl, color = colors.ink }: { name: string; size?: number; color?: string }) {
  return <Image source={icons[name] ?? icons['chevron-right']} contentFit="contain"
    tintColor={color} style={{width: size, height: size}} />;
}

export const iconNames = Object.keys(icons);

type IconButtonProps = {
  name: string;
  label: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  iconSize?: number;
  iconColor?: string;
};

export function IconButton({ name, label, onPress, selected, disabled, style, iconSize = ds.icon.xxl, iconColor }: IconButtonProps) {
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.iconButton, selected && styles.selected, style, disabled && styles.disabled]}
    >
      <Icon name={name} size={iconSize} color={iconColor} />
    </Touch>
  );
}

type PillProps = { label: string; onPress: () => void; selected?: boolean; style?: ViewStyle };

export function Pill({ label, onPress, selected, style }: PillProps) {
  return (
    <Touch accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
      style={[styles.pill, selected && styles.selected, style]}>
      <Text numberOfLines={1} style={[styles.control, selected && styles.selectedText]}>{label}</Text>
    </Touch>
  );
}

type ActionButtonProps = {
  label: string;
  icon?: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  /** Deletes something. Quiet gray with a red label. */
  danger?: boolean;
  style?: ViewStyle;
};

export function ActionButton({ label, icon, onPress, disabled, danger, secondary = danger, style }: ActionButtonProps) {
  return (
    <Touch accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={[styles.action, secondary && styles.secondary, style, disabled && styles.disabled]}>
      {icon && <Icon name={icon} size={ds.icon.md} color={secondary ? colors.ink : colors.background} />}
      <Text style={[styles.control, styles.buttonLabel, !secondary && styles.actionText, danger && styles.dangerText]}>{label}</Text>
    </Touch>
  );
}

export function Field({ style, ...props }: TextInputProps) {
  return <TextInput placeholderTextColor={colors.faint} {...props} style={[styles.field, style]} />;
}

type SearchFieldProps = Pick<TextInputProps, 'value' | 'onChangeText' | 'placeholder' | 'autoFocus'> & {
  style?: ViewStyle;
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
  /** White text and icons, for a dark page behind. */
  onDark?: boolean;
};

export function SearchField({ value, onChangeText, placeholder, autoFocus, style, inputRef, onDark = false }: SearchFieldProps) {
  const ink = onDark ? colors.background : colors.ink;
  return (
    <View style={[styles.search, style]}>
      <Icon name="search" color={ink} />
      <TextInput ref={inputRef} accessibilityLabel={placeholder} placeholder={placeholder} value={value}
        onChangeText={onChangeText} autoFocus={autoFocus} autoCapitalize="none" autoCorrect={false}
        returnKeyType="search" placeholderTextColor={onDark ? colors.onDarkMuted : colors.faint} style={[styles.searchInput, {color: ink}]}
        {...(onDark && {cursorColor: ink, selectionColor: colors.onDarkSelection, selectionHandleColor: ink})} />
      {value ? <IconButton name="close" iconColor={ink} label="Clear search" onPress={() => onChangeText?.('')} style={styles.clear} /> : null}
    </View>
  );
}

/** Side margin of every sheet. Content that has to reach past it takes the value from here. */
export const sheetPadding = ds.space.sheet;

type SheetProps = {
  /** Closes with the opening animation played backwards. */
  mirrored?: boolean;
  visible: boolean;
  onClose: () => void;
  onDismissed?: () => void;
  /** Android back inside a sheet with more steps. Without it, back closes the sheet. */
  onBack?: () => void;
  dismissible?: boolean;
  children: ReactNode;
  maxHeight?: DimensionValue;
};

export function Sheet({ visible, onClose, onDismissed, onBack, dismissible = true, mirrored, children, maxHeight = '87%' }: SheetProps) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const panelHeight = useSharedValue(height);
  if (visible && !mounted) setMounted(true);

  const finish = useCallback(() => {
    setMounted(false);
    onDismissed?.();
  }, [onDismissed]);

  const { progress, drag, shadeStyle, reduced } = usePanelEntrance(visible, mounted ? finish : undefined, mirrored);
  const panelStyle = useAnimatedStyle(() => ({
    transform: [{translateY: reduced ? 0 : (1 - progress.value) * panelHeight.value + drag.value}],
    opacity: reduced ? progress.value : 1,
  }));

  const requestClose = () => { if (dismissible && visible) onClose(); };
  const goBack = () => { if (dismissible && visible) (onBack ?? onClose)(); };

  return (
    <Modal visible={visible || mounted} transparent animationType="none" onRequestClose={goBack} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={styles.modalRoot}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modal}>
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.shade, shadeStyle]} />
          <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Close sheet" onPress={requestClose} />
          <Animated.View accessibilityViewIsModal pointerEvents={visible ? 'auto' : 'none'}
            onLayout={({nativeEvent}) => { panelHeight.value = nativeEvent.layout.height + 5; }}
            style={[styles.sheet, { maxHeight, paddingBottom: Math.max(insets.bottom, 14) }, panelStyle]}>
            <DrawerHandle drag={drag} onClose={requestClose} enabled={dismissible && visible} />
            {children}
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  selectedText: { color: colors.ink },
  iconButton: { width: ds.size.touch, height: ds.size.touch, borderRadius: ds.radius.full, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.surface },
  selected: { backgroundColor: colors.selected },
  disabled: { opacity: 0.4 },
  control: { ...ds.font.button, color: colors.ink, textAlign: 'center' },
  pill: { minHeight: ds.size.touch, borderRadius: ds.radius.full, paddingHorizontal: ds.space.lg, alignItems: 'center', justifyContent: 'center' },
  action: { minHeight: ds.size.button, borderRadius: ds.radius.full, backgroundColor: colors.ink, boxShadow: shadows.control, paddingHorizontal: ds.space.lg, flexDirection: 'row', gap: ds.space.sm, alignItems: 'center', justifyContent: 'center' },
  buttonLabel: { flexShrink: 1 },
  secondary: { backgroundColor: colors.surface, boxShadow: 'none' },
  actionText: { color: colors.background },
  dangerText: { color: colors.negative },
  field: { ...ds.input, minHeight: ds.size.field, borderRadius: ds.radius.group, paddingHorizontal: ds.space.lg, backgroundColor: colors.surface, color: colors.ink },
  search: { height: ds.size.field, borderRadius: ds.radius.full, paddingLeft: ds.space.lg, paddingRight: ds.space.xxs, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, gap: ds.space.md },
  searchInput: { ...ds.input, flex: 1, minWidth: 0, alignSelf: 'stretch', color: colors.ink, paddingVertical: 0, paddingRight: ds.space.md },
  clear: { backgroundColor: 'transparent' },
  modalRoot: { flex: 1 },
  modal: { flex: 1, justifyContent: 'flex-end' },
  shade: { backgroundColor: colors.scrim },
  sheet: { borderTopLeftRadius: ds.radius.sheet, borderTopRightRadius: ds.radius.sheet, paddingHorizontal: sheetPadding, backgroundColor: colors.background, boxShadow: shadows.floating },
});

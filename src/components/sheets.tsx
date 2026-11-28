/**
 * Bottom sheets, action sheets and alert dialogs.
 * Built on RN <Modal> so they behave the same on iOS, Android and web
 * (React Native's Alert is a no-op on web).
 */
import React, { createContext, useContext } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, font, fontFamily, hairline, logColors, radius, spacing, outline } from '@/theme';
import { Icon, type IconName } from './ui';

/**
 * Something that must stay visible *under* every sheet (the live rest-timer bar).
 * Sheets render it at the bottom of their modal and sit above it.
 */
export const SheetAccessory = createContext<React.ReactNode>(null);

export function Sheet({
  visible,
  onClose,
  title,
  subtitle,
  right,
  children,
  footer,
  maxHeight = '80%',
  scroll = true,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxHeight?: `${number}%` | number;
  /** false for content that handles its own gestures (drag-to-reorder) */
  scroll?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const accessory = useContext(SheetAccessory);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdropWrap}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { maxHeight, paddingBottom: accessory ? spacing.lg : spacing.lg + insets.bottom }]}>
          <View style={styles.grabber} />
          {title ? (
            <View style={styles.head}>
              <View style={{ flex: 1, alignItems: 'center' }}>
                <Text style={styles.title}>{title}</Text>
                {subtitle ? (
                  <Text style={styles.subtitle} numberOfLines={1}>
                    {subtitle}
                  </Text>
                ) : null}
              </View>
              {right ? <View style={styles.headRight}>{right}</View> : null}
            </View>
          ) : null}
          {scroll ? (
            <ScrollView bounces={false} contentContainerStyle={{ paddingHorizontal: spacing.lg }} keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
          ) : (
            <View style={{ paddingHorizontal: spacing.lg, flexShrink: 1 }}>{children}</View>
          )}
          {footer ? <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md }}>{footer}</View> : null}
        </View>
        {accessory}
      </View>
    </Modal>
  );
}

export interface SheetAction {
  label: string;
  icon?: IconName;
  /** glyph instead of an icon (set types: W / 1 / F / D) */
  glyph?: string;
  glyphColor?: string;
  destructive?: boolean;
  selected?: boolean;
  onPress: () => void;
}

/** List of actions in a grouped card (exercise ⋯ menu, set type picker). */
export function ActionSheet({ visible, onClose, title, subtitle, actions }: { visible: boolean; onClose: () => void; title?: string; subtitle?: string; actions: SheetAction[] }) {
  return (
    <Sheet visible={visible} onClose={onClose} title={title} subtitle={subtitle}>
      <ActionList actions={actions} onDone={onClose} />
    </Sheet>
  );
}

/**
 * The action rows alone, for use inside an already-open Sheet. `onDone` runs
 * before the action, so an action can swap the sheet's content without a
 * second modal opening while the first is still closing.
 */
export function ActionList({ actions, onDone }: { actions: SheetAction[]; onDone?: () => void }) {
  return (
      <View style={styles.group}>
        {actions.map((a, i) => {
          const c = a.destructive ? logColors.fail : colors.text;
          return (
            <Pressable
              key={a.label}
              onPress={() => {
                onDone?.();
                a.onPress();
              }}
              style={({ pressed }) => [styles.action, i < actions.length - 1 && styles.actionDivider, pressed && { opacity: 0.7 }]}>
              <View style={styles.actionIcon}>
                {a.glyph ? <Text style={[styles.glyph, { color: a.glyphColor ?? colors.text }]}>{a.glyph}</Text> : a.icon ? <Icon name={a.icon} size={20} color={c} /> : null}
              </View>
              <Text style={[styles.actionText, { color: c }]}>{a.label}</Text>
              {a.selected ? <Icon name="checkmark" size={18} color={logColors.accent} /> : null}
            </Pressable>
          );
        })}
      </View>
  );
}

export interface DialogButton {
  label: string;
  style?: 'default' | 'cancel' | 'destructive' | 'primary';
  onPress?: () => void;
}

/** Centered alert (unfinished sets, discard confirm, …). */
export function Dialog({ visible, onClose, title, message, buttons }: { visible: boolean; onClose: () => void; title: string; message?: string; buttons: DialogButton[] }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.dialogWrap}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.dialog}>
          <Text style={styles.dialogTitle}>{title}</Text>
          {message ? <Text style={styles.dialogMsg}>{message}</Text> : null}
          <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
            {buttons.map((b) => (
              <Pressable
                key={b.label}
                onPress={() => {
                  onClose();
                  b.onPress?.();
                }}
                style={({ pressed }) => [
                  styles.dialogBtn,
                  b.style === 'primary' && { backgroundColor: logColors.accent, borderColor: logColors.accent },
                  pressed && { opacity: 0.75 },
                ]}>
                <Text
                  style={[
                    styles.dialogBtnText,
                    b.style === 'destructive' && { color: logColors.fail },
                    b.style === 'cancel' && { color: colors.textDim },
                  ]}>
                  {b.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdropWrap: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { backgroundColor: logColors.surface, borderTopLeftRadius: 16, borderTopRightRadius: 16, borderTopWidth: hairline, borderColor: logColors.hairline, width: '100%', maxWidth: 640, alignSelf: 'center' },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: colors.fillHigh, marginTop: 8, marginBottom: 4 },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: hairline, borderBottomColor: logColors.hairline, marginBottom: spacing.md },
  headRight: { position: 'absolute', right: spacing.lg },
  title: { color: colors.text, fontSize: 17, fontWeight: font.semibold, fontFamily },
  subtitle: { color: colors.textDim, fontSize: 14, fontFamily, marginTop: 2 },
  group: { backgroundColor: logColors.surface2, ...outline, borderRadius: radius.md, overflow: 'hidden', marginBottom: spacing.sm },
  action: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, minHeight: 52 },
  actionDivider: { borderBottomWidth: hairline, borderBottomColor: logColors.hairline },
  actionIcon: { width: 24, alignItems: 'center' },
  glyph: { fontSize: 17, fontWeight: font.bold, fontFamily },
  actionText: { flex: 1, fontSize: 16, fontFamily },
  dialogWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.6)', padding: spacing.xl },
  dialog: { width: '100%', maxWidth: 340, backgroundColor: logColors.canvas, borderRadius: 16, padding: spacing.xl, borderWidth: 1, borderColor: colors.line },
  dialogTitle: { color: colors.text, fontSize: 18, fontWeight: font.semibold, textAlign: 'center', fontFamily },
  dialogMsg: { color: colors.textDim, fontSize: 15, textAlign: 'center', marginTop: spacing.sm, lineHeight: 21, fontFamily },
  dialogBtn: { height: 46, borderRadius: radius.md, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.outline, alignItems: 'center', justifyContent: 'center' },
  dialogBtnText: { color: colors.text, fontSize: 16, fontWeight: font.semibold, fontFamily },
});

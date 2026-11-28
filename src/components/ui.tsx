import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, font, fontFamily, hairline, radius, spacing, type, outline } from '@/theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Ionicons — prefer the `-outline` variants; use filled only for active/selected states. */
export function Icon({ name, size = 20, color = colors.text }: { name: IconName; size?: number; color?: string }) {
  return <Ionicons name={name} size={size} color={color} />;
}

// ---------------------------------------------------------------- text
type TxtVariant = keyof typeof type;
export function Txt({
  v = 'body',
  style,
  color,
  children,
  numberOfLines,
}: {
  v?: TxtVariant;
  style?: StyleProp<TextStyle>;
  color?: string;
  children: React.ReactNode;
  numberOfLines?: number;
}) {
  return (
    <Text numberOfLines={numberOfLines} style={[type[v], color ? { color } : null, style]}>
      {children}
    </Text>
  );
}

// ---------------------------------------------------------------- layout
/**
 * Standard screen: black background, safe-area aware, scrollable, 640px max width on web.
 * Tab screens pass `title` (large left-aligned title, Hevy-style) with optional
 * `subtitle` and `right` actions. Pushed screens pass `stackTitle` to set the native header.
 */
export function Screen({
  children,
  title,
  subtitle,
  right,
  stackTitle,
  scroll = true,
  edges = ['top'],
  contentStyle,
}: {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  right?: React.ReactNode;
  stackTitle?: string;
  scroll?: boolean;
  edges?: ('top' | 'bottom')[];
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const header = title ? (
    <View style={styles.header}>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt v="title">{title}</Txt>
        {subtitle ? <Txt v="small">{subtitle}</Txt> : null}
      </View>
      {right ? <View style={styles.headerRight}>{right}</View> : null}
    </View>
  ) : null;
  const body = (
    <View style={[styles.content, contentStyle]}>
      {header}
      {children}
    </View>
  );
  return (
    <SafeAreaView style={styles.screen} edges={stackTitle ? ['bottom'] : edges}>
      {stackTitle ? <Stack.Screen options={{ title: stackTitle }} /> : null}
      {scroll ? (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {body}
        </ScrollView>
      ) : (
        body
      )}
    </SafeAreaView>
  );
}

/** Rounded card. `accent` only lifts the border slightly — never a red glow. */
export function Card({ children, style, onPress, accent }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; accent?: boolean }) {
  const s = [styles.card, accent && styles.cardAccent, style];
  if (onPress)
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [s, pressed && styles.cardPressed]}>
        {children}
      </Pressable>
    );
  return <View style={s}>{children}</View>;
}

export function Row({ children, style, gap = spacing.sm }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Section({ title, action, onAction, children }: { title: string; action?: string; onAction?: () => void; children: React.ReactNode }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: 2 }}>
        <Txt v="h3" style={{ fontSize: 17 }}>{title}</Txt>
        {action ? (
          <Pressable onPress={onAction} hitSlop={10} style={{ minHeight: 44, justifyContent: 'center', marginVertical: -12, paddingLeft: 12 }}>
            <Txt v="small" color={colors.textDim} style={{ fontWeight: font.medium }}>
              {action}
            </Txt>
          </Pressable>
        ) : null}
      </Row>
      {children}
    </View>
  );
}

/** Inset-grouped list (iOS settings style): rows separated by hairlines, no per-row cards. */
export function ListGroup({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={[styles.group, style]}>
      {items.map((c, i) => (
        <View key={i}>
          {c}
          {i < items.length - 1 ? <View style={styles.groupDivider} /> : null}
        </View>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------- controls
export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  style,
  small,
}: {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
}) {
  const bg = variant === 'primary' ? colors.red : variant === 'secondary' || variant === 'danger' ? colors.fill : 'transparent';
  const fg = variant === 'danger' ? colors.red : variant === 'ghost' ? colors.textDim : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        small && styles.btnSmall,
        { backgroundColor: bg },
        variant === 'secondary' && { borderWidth: 1, borderColor: colors.outline },
        variant === 'danger' && { borderWidth: 1, borderColor: colors.red },
        pressed && { opacity: 0.75 },
        disabled && { opacity: 0.35 },
        style,
      ]}>
      {icon ? <Icon name={icon} size={small ? 16 : 18} color={fg} /> : null}
      <Text style={[styles.btnText, small && styles.btnTextSmall, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({ name, onPress, color = colors.text, size = 22, badge }: { name: IconName; onPress?: () => void; color?: string; size?: number; badge?: number }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.5 }]}>
      <Icon name={name} size={size} color={color} />
      {badge ? <View style={styles.badgeDot} /> : null}
    </Pressable>
  );
}

/** Small tag. Neutral by default; `color` tints the text (use for status: done, missed, run type). */
export function Pill({ label, color, filled }: { label: string; color?: string; filled?: boolean }) {
  return (
    <View style={[styles.pill, filled && { backgroundColor: color ?? colors.text }]}>
      {color && !filled ? <View style={[styles.pillDot, { backgroundColor: color }]} /> : null}
      <Text style={[styles.pillText, { color: filled ? colors.bg : colors.text }]}>{label}</Text>
    </View>
  );
}

/** iOS-style segmented control: dark track, lighter thumb, white text. */
export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.segment}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={[styles.segmentItem, active && styles.segmentActive]}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.segmentText, active && styles.segmentTextActive]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ToggleRow({ label, hint, value, onChange, icon }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void; icon?: IconName }) {
  return (
    <Row style={styles.listRow} gap={spacing.md}>
      {icon ? <Icon name={icon} color={colors.textDim} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Txt v="body">{label}</Txt>
        {hint ? <Txt v="caption">{hint}</Txt> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.fillHigh, true: colors.red }}
        thumbColor={colors.text}
        {...({ activeThumbColor: colors.text } as object)}
      />
    </Row>
  );
}

export function ListRow({ label, hint, icon, onPress, right }: { label: string; hint?: string; icon?: IconName; onPress?: () => void; right?: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.listRow, pressed && { opacity: 0.6 }]}>
      <Row gap={spacing.md}>
        {icon ? <Icon name={icon} color={colors.textDim} /> : null}
        <View style={{ flex: 1, gap: 2 }}>
          <Txt v="body">{label}</Txt>
          {hint ? <Txt v="caption">{hint}</Txt> : null}
        </View>
        {right ?? (onPress ? <Icon name="chevron-forward" color={colors.textMuted} size={18} /> : null)}
      </Row>
    </Pressable>
  );
}

export function Field({ label, style, ...props }: TextInputProps & { label?: string }) {
  return (
    <View style={{ gap: 6, flex: (style as ViewStyle)?.flex }}>
      {label ? <Txt v="caption">{label}</Txt> : null}
      <TextInput placeholderTextColor={colors.textMuted} style={[styles.input, style]} {...props} />
    </View>
  );
}

/** Rounded-square thumbnail placeholder (exercise images, avatars without photos). */
export function Thumb({ icon = 'barbell-outline', size = 44 }: { icon?: IconName; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.28, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={size * 0.48} color={colors.textDim} />
    </View>
  );
}

export function Avatar({ name, color, size = 40 }: { name: string; color: string; size?: number }) {
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('');
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line }}>
      <Text style={{ color: colors.text, fontWeight: font.semibold, fontSize: size * 0.36, fontFamily }}>{initials}</Text>
    </View>
  );
}

export function Stat({ label, value, unit, color }: { label: string; value: string | number; unit?: string; color?: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Txt v="caption">{label}</Txt>
      <Row gap={3} style={{ alignItems: 'baseline' }}>
        <Txt v="h2" color={color} style={{ fontSize: 20, fontWeight: font.bold }}>
          {value}
        </Txt>
        {unit ? <Txt v="caption">{unit}</Txt> : null}
      </Row>
    </View>
  );
}

export function Loading() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl }}>
      <ActivityIndicator color={colors.textDim} />
    </View>
  );
}

export function Empty({ icon = 'sparkles-outline', title, body }: { icon?: IconName; title: string; body?: string }) {
  return (
    <Card style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl }}>
      <Icon name={icon} size={26} color={colors.textMuted} />
      <Txt v="h3">{title}</Txt>
      {body ? <Txt v="small" style={{ textAlign: 'center' }}>{body}</Txt> : null}
    </Card>
  );
}

export function Divider() {
  return <View style={{ height: hairline, backgroundColor: colors.hairline }} />;
}

export function goBack(fallback: string) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback as never);
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scroll: { flexGrow: 1 },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxl * 2, gap: spacing.xl, width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, marginTop: spacing.md, marginBottom: -spacing.sm },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingTop: 4 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: hairline, borderColor: colors.border, padding: spacing.lg, gap: spacing.md },
  cardAccent: { borderColor: colors.fillHigh },
  cardPressed: { opacity: 0.7 },
  group: { overflow: 'hidden', backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: hairline, borderColor: colors.border, paddingHorizontal: spacing.lg },
  groupDivider: { height: hairline, backgroundColor: colors.hairline },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, minHeight: 50, paddingHorizontal: spacing.lg, borderRadius: radius.md },
  btnSmall: { minHeight: 34, paddingHorizontal: spacing.md, borderRadius: radius.sm, gap: 6 },
  btnText: { fontFamily, fontWeight: font.semibold, fontSize: 16 },
  btnTextSmall: { fontSize: 14 },
  // 44×44 real box: react-native-web ignores hitSlop, so the visible target must be big enough
  iconBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  badgeDot: { position: 'absolute', top: 9, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.red, borderWidth: 1.5, borderColor: colors.bg },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.fill, ...outline, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3, alignSelf: 'flex-start' },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
  pillText: { fontFamily, fontSize: 12, fontWeight: font.medium },
  segment: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.md, padding: 3, borderWidth: hairline, borderColor: colors.border },
  segmentItem: { flex: 1, paddingVertical: 8, paddingHorizontal: 4, alignItems: 'center', borderRadius: 9 },
  segmentActive: { backgroundColor: colors.text },
  segmentText: { fontFamily, color: colors.textDim, fontWeight: font.medium, fontSize: 14 },
  segmentTextActive: { color: colors.bg, fontWeight: font.semibold },
  listRow: { paddingVertical: 13 },
  input: { fontFamily, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, color: colors.text, paddingHorizontal: spacing.lg, paddingVertical: 13, fontSize: 16 },
});

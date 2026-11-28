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

import { colors, radius, spacing, type } from '@/theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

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
 * Standard screen: black background, safe-area aware, scrollable, max width on web.
 * Pass `title` to render a bold in-content header (tab screens), or use
 * `stackTitle` for pushed screens to set the native header title.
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
      <View style={{ flex: 1 }}>
        {subtitle ? <Txt v="label" color={colors.red}>{subtitle}</Txt> : null}
        <Txt v="h1">{title}</Txt>
      </View>
      {right}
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

export function Card({ children, style, onPress, accent }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; accent?: boolean }) {
  const s = [styles.card, accent && styles.cardAccent, style];
  if (onPress)
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [s, pressed && styles.pressed]}>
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
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt v="label">{title}</Txt>
        {action ? (
          <Pressable onPress={onAction} hitSlop={8}>
            <Txt v="label" color={colors.red}>{action}</Txt>
          </Pressable>
        ) : null}
      </Row>
      {children}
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
  const bg = variant === 'primary' ? colors.red : variant === 'secondary' ? colors.surfaceHigh : 'transparent';
  const fg = variant === 'ghost' ? colors.red : variant === 'danger' ? colors.redBright : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        small && styles.btnSmall,
        { backgroundColor: bg, borderColor: variant === 'secondary' || variant === 'danger' ? colors.border : 'transparent' },
        (pressed || disabled) && { opacity: disabled ? 0.4 : 0.8 },
        style,
      ]}>
      {icon ? <Icon name={icon} size={small ? 16 : 18} color={fg} /> : null}
      <Text style={[styles.btnText, small && { fontSize: 13 }, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({ name, onPress, color = colors.text, size = 22, badge }: { name: IconName; onPress?: () => void; color?: string; size?: number; badge?: number }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}>
      <Icon name={name} size={size} color={color} />
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function Pill({ label, color = colors.red, filled }: { label: string; color?: string; filled?: boolean }) {
  return (
    <View style={[styles.pill, { borderColor: color, backgroundColor: filled ? color : 'transparent' }]}>
      <Text style={[styles.pillText, { color: filled ? colors.bg : color }]}>{label}</Text>
    </View>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.segment}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={[styles.segmentItem, active && styles.segmentActive]}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.segmentText, active && { color: colors.text }]}>{o.label}</Text>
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
      <View style={{ flex: 1 }}>
        <Txt v="h3">{label}</Txt>
        {hint ? <Txt v="small">{hint}</Txt> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.border, true: colors.red }}
        thumbColor={colors.text}
        {...({ activeThumbColor: colors.text } as object)}
      />
    </Row>
  );
}

export function ListRow({ label, hint, icon, onPress, right }: { label: string; hint?: string; icon?: IconName; onPress?: () => void; right?: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.listRow, pressed && styles.pressed]}>
      <Row gap={spacing.md}>
        {icon ? <Icon name={icon} color={colors.red} /> : null}
        <View style={{ flex: 1 }}>
          <Txt v="h3">{label}</Txt>
          {hint ? <Txt v="small">{hint}</Txt> : null}
        </View>
        {right ?? (onPress ? <Icon name="chevron-forward" color={colors.textMuted} size={18} /> : null)}
      </Row>
    </Pressable>
  );
}

export function Field({ label, style, ...props }: TextInputProps & { label?: string }) {
  return (
    <View style={{ gap: 6, flex: (style as ViewStyle)?.flex }}>
      {label ? <Txt v="label">{label}</Txt> : null}
      <TextInput placeholderTextColor={colors.textMuted} style={[styles.input, style]} {...props} />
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
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontWeight: '900', fontSize: size * 0.38 }}>{initials}</Text>
    </View>
  );
}

export function Stat({ label, value, unit, color }: { label: string; value: string | number; unit?: string; color?: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Txt v="label">{label}</Txt>
      <Row gap={4} style={{ alignItems: 'baseline' }}>
        <Txt v="h1" color={color} style={{ fontSize: 24 }}>{value}</Txt>
        {unit ? <Txt v="small">{unit}</Txt> : null}
      </Row>
    </View>
  );
}

export function Loading() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl }}>
      <ActivityIndicator color={colors.red} />
    </View>
  );
}

export function Empty({ icon = 'sparkles', title, body }: { icon?: IconName; title: string; body?: string }) {
  return (
    <Card style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl }}>
      <Icon name={icon} size={28} color={colors.textMuted} />
      <Txt v="h3">{title}</Txt>
      {body ? <Txt v="small" style={{ textAlign: 'center' }}>{body}</Txt> : null}
    </Card>
  );
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />;
}

export function goBack(fallback: string) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback as never);
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scroll: { flexGrow: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl * 2, gap: spacing.lg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md, marginTop: spacing.sm },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, gap: spacing.md },
  cardAccent: { borderColor: colors.red, backgroundColor: '#120302' },
  pressed: { opacity: 0.75 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingVertical: 14, paddingHorizontal: spacing.lg, borderRadius: radius.md, borderWidth: 1 },
  btnSmall: { paddingVertical: 8, paddingHorizontal: spacing.md },
  btnText: { fontWeight: '900', fontSize: 15, letterSpacing: 0.5, textTransform: 'uppercase' },
  iconBtn: { padding: 6 },
  badge: { position: 'absolute', top: 0, right: 0, backgroundColor: colors.red, borderRadius: 8, minWidth: 16, height: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '900' },
  pill: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' },
  pillText: { fontSize: 11, fontWeight: '900', letterSpacing: 1, textTransform: 'uppercase' },
  segment: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 3 },
  segmentItem: { flex: 1, paddingVertical: 9, paddingHorizontal: 2, alignItems: 'center', borderRadius: radius.sm },
  segmentActive: { backgroundColor: colors.red },
  segmentText: { color: colors.textDim, fontWeight: '800', fontSize: 12, letterSpacing: 0.3, textTransform: 'uppercase' },
  listRow: { paddingVertical: spacing.md },
  input: { backgroundColor: colors.surfaceHigh, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, color: colors.text, paddingHorizontal: spacing.md, paddingVertical: 12, fontSize: 16, fontWeight: '600' },
});

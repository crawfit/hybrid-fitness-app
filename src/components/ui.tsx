import { router, Stack } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator,
  Image,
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

import { useSession } from '@/state';
import { useActiveWorkout } from '@/state/workout';
import { colors, F, hairline, radius, spacing, type } from '@/theme';
import { avatarFor } from './avatars';
import { LucideIconByName, type IconName } from './icons';
import { useTabBarSpace } from './tabBarMetrics';

export type { IconName } from './icons';

/** Lucide line icon (stroke 1.6-1.75) by its app name; never placed on a coloured tile. */
export function Icon({ name, size = 20, color = colors.text }: { name: IconName; size?: number; color?: string }) {
  return <LucideIconByName name={name} size={size} color={color} />;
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

// ---------------------------------------------------------------- chrome

/** Space reserved at the bottom of tab screens for the floating pill tab bar. */
export { TAB_BAR_SPACE, useTabBarSpace } from './tabBarMetrics';
/** Extra room when the floating active-workout pill (ResumeBar) sits above the tab bar. */
export const RESUME_BAR_SPACE = 84;

/**
 * Top bar for root tabs.
 *  - default: avatar (→ profile/settings) left, centered title, circular buttons right.
 *  - `large` (Everfit-style): optional uppercase kicker over a big left-aligned page title,
 *    circular buttons + avatar on the right.
 */
export function TopBar({ title, subtitle, right, large, kicker, hideAvatar }: { hideAvatar?: boolean; title: string; subtitle?: string; right?: React.ReactNode; large?: boolean; kicker?: string }) {
  const { user, session } = useSession();
  const avatar = user && !hideAvatar ? (
    <Pressable onPress={() => router.push(session?.role === 'client' ? '/me' : '/settings')} accessibilityLabel="Profile" style={styles.topAvatar}>
      <Avatar id={user.id} name={user.name} color={user.avatarColor} size={36} />
    </Pressable>
  ) : null;
  if (large)
    return (
      <View style={styles.topLarge}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          {kicker ? <Txt v="kicker">{kicker}</Txt> : null}
          <Text style={type.page} numberOfLines={2}>
            {title}
          </Text>
          {subtitle ? <Txt v="small">{subtitle}</Txt> : null}
        </View>
        <View style={styles.topLargeRight}>
          {right}
          {avatar}
        </View>
      </View>
    );
  return (
    <View style={styles.topBar}>
      <View style={styles.topSide}>{avatar}</View>
      <View style={[styles.topCenter, { pointerEvents: 'none' }]}>
        <Text style={styles.topTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.topSub} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View style={[styles.topSide, { justifyContent: 'flex-end' }]}>{right}</View>
    </View>
  );
}

/**
 * Standard screen: black canvas, safe-area aware, scrollable, 640px max width on web.
 * Tab screens pass `title` → Strava TopBar (centered title, avatar left, `right`
 * circular buttons) and get bottom space for the floating pill tab bar.
 * Pushed screens pass `stackTitle` to set the native (centered) header.
 */
export function Screen({
  children,
  title,
  subtitle,
  right,
  large,
  hideAvatar,
  kicker,
  stackTitle,
  scroll = true,
  edges = ['top'],
  contentStyle,
}: {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  right?: React.ReactNode;
  /** Everfit-style big left-aligned page title (with optional `kicker`). */
  large?: boolean;
  kicker?: string;
  /** the Me tab shows its own, bigger avatar */
  hideAvatar?: boolean;
  stackTitle?: string;
  scroll?: boolean;
  edges?: ('top' | 'bottom')[];
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const isTab = !!title;
  const { session } = useSession();
  const { workout: active } = useActiveWorkout(session?.userId ?? '');
  const bottom = useTabBarSpace() + (active ? RESUME_BAR_SPACE : 0);
  const body = <View style={[styles.content, contentStyle, isTab && { paddingBottom: bottom }]}>{children}</View>;
  return (
    <SafeAreaView style={styles.screen} edges={stackTitle ? ['bottom'] : edges}>
      {stackTitle ? <Stack.Screen options={{ title: stackTitle }} /> : null}
      {isTab ? <TopBar title={title!} subtitle={subtitle} right={right} large={large} kicker={kicker} hideAvatar={hideAvatar} /> : null}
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

/** Grey card on the black canvas (lift = the grey step, no shadows). */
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
    <View style={{ gap: spacing.sm + 2 }}>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: 2 }}>
        <Txt v="title">
          {title}
        </Txt>
        {action ? (
          <Pressable onPress={onAction} hitSlop={10} style={{ minHeight: 44, justifyContent: 'center', marginVertical: -12, paddingLeft: 12 }}>
            <Txt v="small" color={colors.textDim} style={{ ...F.semibold }}>
              {action}
            </Txt>
          </Pressable>
        ) : null}
      </Row>
      {children}
    </View>
  );
}

/** Grouped rows inside one grey card, hairlines between rows. */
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

/** Primary = the screen's one red CTA. Secondary = raised neutral pill (no border). */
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
  /** primary = the screen's single red CTA; inverse = white pill for a strong action on overlays */
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'inverse';
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
}) {
  const fg = variant === 'danger' ? colors.heart : variant === 'ghost' ? colors.textDim : variant === 'primary' ? colors.onAccent : variant === 'inverse' ? colors.bg : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        small && styles.btnSmall,
        variant === 'primary' && { backgroundColor: pressed ? colors.redPressed : colors.red },
        (variant === 'secondary' || variant === 'danger') && { backgroundColor: colors.surface },
        variant === 'inverse' && { backgroundColor: colors.text },
        pressed && variant !== 'primary' && { opacity: 0.75 },
        disabled && { opacity: 0.35 },
        style,
      ]}>
      {icon ? <Icon name={icon} size={small ? 16 : 18} color={fg} /> : null}
      <Text style={[styles.btnText, small && styles.btnTextSmall, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

/**
 * Icon button with a real 44×44 target (react-native-web ignores hitSlop).
 * `circle` = Strava top-bar style: 40px circular outline with a white glyph.
 */
export function IconButton({
  name,
  onPress,
  color = colors.text,
  size = 22,
  badge,
  circle,
  label,
}: {
  name: IconName;
  onPress?: () => void;
  color?: string;
  size?: number;
  badge?: number;
  circle?: boolean;
  label?: string;
}) {
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.5 }]}>
      <View style={circle ? styles.circleBtn : undefined}>
        <Icon name={name} size={circle ? 20 : size} color={color} />
      </View>
      {badge ? <View style={[styles.badgeDot, circle && { top: 4, right: 4 }]} /> : null}
    </Pressable>
  );
}

/** Small tag. Neutral by default; `color` adds a dot (status / run type); `filled` = solid. */
export function Pill({ label, color, filled }: { label: string; color?: string; filled?: boolean }) {
  return (
    <View style={[styles.pill, filled && { backgroundColor: color ?? colors.text, borderColor: color ?? colors.text }]}>
      {color && !filled ? <View style={[styles.pillDot, { backgroundColor: color }]} /> : null}
      <Text style={[styles.pillText, { color: filled ? colors.bg : colors.text }]}>{label}</Text>
    </View>
  );
}

/**
 * Filter selector.
 *  - default: Strava pill chips — selected = red text + 1.5px red stroke on a soft red fill
 *  - `underline`: primary views — selected white text + 2px red underline
 */
export function Segmented<T extends string>({ options, value, onChange, underline }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; underline?: boolean }) {
  if (underline)
    return (
      <View style={styles.underlineWrap}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <Pressable key={o.value} onPress={() => onChange(o.value)} style={styles.underlineItem} accessibilityRole="tab" accessibilityState={{ selected: active }}>
              <Text style={[styles.underlineText, active && { color: colors.text }]}>{o.label}</Text>
              <View style={[styles.underlineBar, active && { backgroundColor: colors.selected }]} />
            </Pressable>
          );
        })}
      </View>
    );
  return (
    <View style={styles.chipRow}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={[styles.chip, active && styles.chipActive]} accessibilityRole="button" accessibilityState={{ selected: active }}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.chipText, active && styles.chipTextActive]}>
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
      {icon ? <Icon name={icon} size={22} color={colors.text} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Txt v="h3">{label}</Txt>
        {hint ? <Txt v="small">{hint}</Txt> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.fillHigh, true: colors.green }}
        thumbColor={colors.white}
        {...({ activeThumbColor: colors.white } as object)}
      />
    </Row>
  );
}

export function ListRow({ label, hint, icon, onPress, right }: { label: string; hint?: string; icon?: IconName; onPress?: () => void; right?: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.listRow, pressed && { opacity: 0.6 }]}>
      <Row gap={spacing.md}>
        {icon ? <Icon name={icon} size={22} color={colors.text} /> : null}
        <View style={{ flex: 1, gap: 2 }}>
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
      {label ? <Txt v="statLabel">{label}</Txt> : null}
      <TextInput placeholderTextColor={colors.textMuted} style={[styles.input, style]} {...props} />
    </View>
  );
}

/** Leading icon for a row: a plain line icon in a fixed-width slot (no coloured tile). */
export function Thumb({ icon = 'barbell-outline', size = 44, color = colors.textDim }: { icon?: IconName; size?: number; color?: string; tint?: string }) {
  return (
    <View style={{ width: size * 0.6, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={Math.min(22, size * 0.5)} color={color} />
    </View>
  );
}

/** User avatar: generated illustration when we have one (by user id), else initials. */
export function Avatar({ name, color, size = 40, id, ring }: { name: string; color?: string; size?: number; id?: string; ring?: string }) {
  const src = id ? avatarFor(id) : undefined;
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('');
  const inner = ring ? size - 6 : size;
  const face = (
    <View style={{ width: inner, height: inner, borderRadius: inner / 2, overflow: 'hidden', backgroundColor: color ?? colors.fill, alignItems: 'center', justifyContent: 'center' }}>
      {src ? <Image source={src} style={{ width: inner, height: inner }} accessibilityLabel={name} /> : <Text style={{ color: colors.white, ...F.semibold, fontSize: inner * 0.38 }}>{initials}</Text>}
    </View>
  );
  if (!ring) return face;
  return <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: ring, alignItems: 'center', justifyContent: 'center' }}>{face}</View>;
}

/** Strava stat: small grey label ABOVE a big bold tabular value. */
export function Stat({ label, value, unit, color }: { label: string; value: string | number; unit?: string; color?: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Txt v="statLabel">{label}</Txt>
      <Row gap={3} style={{ alignItems: 'baseline' }}>
        <Txt v="stat" color={color}>
          {value}
        </Txt>
        {unit ? <Txt v="statLabel">{unit}</Txt> : null}
      </Row>
    </View>
  );
}

/** Quiet tag: neutral chip fill, coloured dot/icon only (no tinted fills or outlines). */
export function Badge({ label, color, icon }: { label: string; color: string; icon?: IconName }) {
  return (
    <View style={styles.badge}>
      {icon ? <Icon name={icon} size={13} color={color} /> : <View style={[styles.pillDot, { backgroundColor: color }]} />}
      <Text style={styles.badgeText}>{label}</Text>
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
      {body ? (
        <Txt v="small" style={{ textAlign: 'center' }}>
          {body}
        </Txt>
      ) : null}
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
  content: { paddingHorizontal: spacing.page, paddingTop: spacing.sm, paddingBottom: spacing.xxl * 2, gap: spacing.md, width: '100%', maxWidth: 640, alignSelf: 'center' },
  topLarge: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, paddingHorizontal: spacing.page, paddingTop: spacing.md, paddingBottom: spacing.md, width: '100%', maxWidth: 640, alignSelf: 'center' },
  topLargeRight: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingBottom: 2 },
  topBar: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, width: '100%', maxWidth: 640, alignSelf: 'center' },
  topSide: { width: 104, flexDirection: 'row', alignItems: 'center', gap: 2 },
  topAvatar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  topCenter: { flex: 1, alignItems: 'center' },
  topTitle: { ...F.semibold, fontSize: 17, color: colors.text },
  topSub: { ...F.medium, fontSize: 12, color: colors.textDim, marginTop: 1 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  cardAccent: { backgroundColor: colors.surface },
  cardPressed: { opacity: 0.8 },
  group: { overflow: 'hidden', backgroundColor: colors.card, borderRadius: radius.lg, paddingHorizontal: spacing.lg },
  groupDivider: { height: hairline, backgroundColor: colors.hairline },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, minHeight: 50, paddingHorizontal: spacing.xl, borderRadius: radius.pill },
  btnSmall: { minHeight: 36, paddingHorizontal: spacing.md, gap: 6 },
  btnText: { ...F.semibold, fontSize: 16 },
  btnTextSmall: { fontSize: 13 },
  iconBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  circleBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  badgeDot: { position: 'absolute', top: 9, right: 9, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.text, borderWidth: 1.5, borderColor: colors.bg },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.fill, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  pillDot: { width: 7, height: 7, borderRadius: 4 },
  pillText: { ...F.medium, fontSize: 12 },
  chipRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  chip: { flexGrow: 1, flexBasis: 0, minWidth: 64, height: 36, borderRadius: radius.pill, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md },
  chipActive: { backgroundColor: colors.selectedFill },
  chipText: { ...F.medium, fontSize: 13, color: colors.textDim },
  chipTextActive: { color: colors.selected },
  underlineWrap: { flexDirection: 'row', borderBottomWidth: hairline, borderBottomColor: colors.pageHairline },
  underlineItem: { flex: 1, alignItems: 'center', paddingTop: 10, minHeight: 44, justifyContent: 'space-between' },
  underlineText: { ...F.medium, fontSize: 16, color: colors.textDim },
  underlineBar: { height: 2, alignSelf: 'stretch', marginHorizontal: spacing.lg, borderRadius: 1, backgroundColor: 'transparent', marginTop: 8 },
  listRow: { minHeight: 56, paddingVertical: 12, justifyContent: 'center' },
  input: { ...F.regular, backgroundColor: colors.fill, borderRadius: radius.md, color: colors.text, paddingHorizontal: spacing.lg, paddingVertical: 13, fontSize: 16 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, backgroundColor: colors.fill, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  badgeText: { ...F.medium, fontSize: 12, color: colors.text },
});

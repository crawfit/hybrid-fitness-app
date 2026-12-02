import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/ui';
import type { AssignedRun, RunStep, RunWorkoutItem } from '@/data';
import { formatDurationCompact, formatPace } from '@/lib/format';
import { INTENSITY_META, RUN_TYPE_META, flattenSteps, sessionItems, sessionPaceRange, sessionStatus, stepDurationSec, stepLabel, workoutTotals } from '@/lib/runs';
import { colors, F, spacing } from '@/theme';

/** "5:35–6:05 /km" or "3:45 /km" */
export function paceText(p: { paceSec?: number; paceMaxSec?: number }, unit = true) {
  if (!p.paceSec) return 'By feel';
  const s = p.paceMaxSec && p.paceMaxSec !== p.paceSec ? `${formatPace(p.paceSec)}–${formatPace(p.paceMaxSec)}` : formatPace(p.paceSec);
  return unit ? `${s} /km` : s;
}

/** "800 m", "2 km", "1.6 km", "90 s", "2 min" */
export function stepAmount(s: RunStep) {
  if (s.distanceM) return s.distanceM < 1000 ? `${s.distanceM} m` : `${Math.round(s.distanceM / 100) / 10} km`;
  const d = s.durationSec ?? 0;
  return d < 120 ? `${d} s` : `${Math.round(d / 60)} min`;
}

export const kmText = (m: number) => `${Math.round(m / 100) / 10} km`;

/**
 * Runna-style structure bar: one block per step, width = time, height + colour = intensity.
 */
export function StepBar({ items, height = 40, gap = 2 }: { items: RunWorkoutItem[]; height?: number; gap?: number }) {
  const steps = flattenSteps(items);
  const total = steps.reduce((n, s) => n + stepDurationSec(s), 0) || 1;
  return (
    <View style={[styles.bar, { height, gap }]} accessibilityRole="image" accessibilityLabel="Workout structure">
      {steps.map((s, i) => {
        const m = INTENSITY_META[s.intensity];
        return <View key={i} style={{ flexGrow: stepDurationSec(s) / total, flexBasis: 0, minWidth: 2, height: `${30 + m.level * 11.6}%`, backgroundColor: m.color, borderRadius: 2 }} />;
      })}
    </View>
  );
}

/** Step list: flat steps and repeat blocks ("6 ×") with their children indented. */
export function StepList({ items }: { items: RunWorkoutItem[] }) {
  return (
    <View style={styles.group}>
      {items.map((it, i) =>
        it.kind === 'repeat' ? (
          <View key={it.id} style={[i > 0 && styles.divider, { paddingVertical: 12 }]}>
            <View style={styles.repeatHead}>
              <Icon name="repeat-outline" size={16} color={colors.textDim} />
              <Text style={styles.repeatTitle}>
                {it.times} × {it.steps.map((s) => stepAmount(s)).join(' + ')}
              </Text>
              <Text style={styles.repeatMeta}>{kmText(workoutTotals([it]).distanceM)}</Text>
            </View>
            <View style={styles.repeatBody}>
              {it.steps.map((s) => (
                <StepRow key={s.id} s={s} nested />
              ))}
            </View>
          </View>
        ) : (
          <View key={it.id} style={i > 0 && styles.divider}>
            <StepRow s={it} />
          </View>
        ),
      )}
    </View>
  );
}

function StepRow({ s, nested }: { s: RunStep; nested?: boolean }) {
  const m = INTENSITY_META[s.intensity];
  const recovery = s.intensity === 'recovery';
  return (
    <View style={[styles.step, nested && { paddingVertical: 8 }]}>
      <View style={[styles.stripe, { backgroundColor: m.color }]} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={styles.stepName}>
          {stepLabel(s)} <Text style={styles.stepAmount}>· {stepAmount(s)}</Text>
        </Text>
        <Text style={styles.stepMeta}>{recovery && !s.paceSec ? 'Easy jog, keep moving' : `${m.label} · ~${formatDurationCompact(stepDurationSec(s))}`}</Text>
      </View>
      <Text style={styles.stepPace}>{recovery && !s.paceSec ? '' : paceText(s)}</Text>
    </View>
  );
}

const STATUS = {
  done: { label: 'Done', color: colors.green, icon: 'checkmark-circle' as const },
  missed: { label: 'Missed', color: colors.textMuted, icon: 'close-circle-outline' as const },
  today: { label: 'Today', color: colors.text, icon: 'chevron-forward' as const },
  upcoming: { label: '', color: colors.textMuted, icon: 'chevron-forward' as const },
};

/** One planned session in the week list: day, title, distance · pace · time, mini structure bar, status. */
export function SessionRow({ a, todayISO, day }: { a: AssignedRun; todayISO: string; day: string }) {
  const items = sessionItems(a);
  const tot = workoutTotals(items);
  const status = sessionStatus(a, todayISO);
  const st = STATUS[status];
  const meta = RUN_TYPE_META[a.type];
  return (
    <Pressable
      onPress={() => router.push(`/run-session/${a.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${day}: ${a.title ?? meta.label}, ${status}`}
      style={({ pressed }) => [styles.session, pressed && { opacity: 0.7 }]}>
      <View style={styles.dayCol}>
        <Text style={[styles.day, status === 'today' && { color: colors.text }]}>{day}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
        <View style={styles.titleRow}>
          <View style={[styles.dot, { backgroundColor: meta.color }]} />
          <Text style={[styles.sessionTitle, status === 'missed' && { color: colors.textDim }]} numberOfLines={1}>
            {a.title ?? `${meta.label} run`}
          </Text>
        </View>
        <Text style={styles.sessionMeta} numberOfLines={1}>
          {kmText(tot.distanceM)} · {paceText(sessionPaceRange(items))} · ~{formatDurationCompact(tot.durationSec)}
        </Text>
        <StepBar items={items} height={14} gap={1} />
      </View>
      <View style={styles.statusCol}>
        <Icon name={st.icon} size={status === 'done' ? 22 : 18} color={st.color} />
        {st.label ? <Text style={[styles.statusText, { color: st.color }]}>{st.label}</Text> : null}
      </View>
    </Pressable>
  );
}

/** A day with no run (Hyrox on Train, rest day). */
export function NoRunRow({ day, title, hint, icon }: { day: string; title: string; hint: string; icon: 'barbell-outline' | 'bed-outline' }) {
  return (
    <View style={[styles.session, { minHeight: 56 }]}>
      <View style={styles.dayCol}>
        <Text style={styles.day}>{day}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={styles.restTitle}>{title}</Text>
        <Text style={styles.sessionMeta}>{hint}</Text>
      </View>
      <View style={styles.statusCol}>
        <Icon name={icon} size={18} color={colors.textMuted} />
      </View>
    </View>
  );
}

export function sessionSummaryText(a: AssignedRun) {
  const items = sessionItems(a);
  return `${kmText(workoutTotals(items).distanceM)} · ${paceText(sessionPaceRange(items))}`;
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'flex-end', width: '100%' },
  group: { backgroundColor: colors.card, borderRadius: 16, paddingHorizontal: 16 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 14 },
  stripe: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  stepName: { color: colors.text, fontSize: 16, ...F.medium },
  stepAmount: { color: colors.text, fontSize: 16, ...F.semibold, fontVariant: ['tabular-nums'] },
  stepMeta: { color: colors.textDim, fontSize: 13, ...F.regular },
  stepPace: { color: colors.text, fontSize: 16, ...F.semibold, fontVariant: ['tabular-nums'] },
  repeatHead: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 28 },
  repeatTitle: { flex: 1, color: colors.text, fontSize: 16, ...F.semibold, fontVariant: ['tabular-nums'] },
  repeatMeta: { color: colors.textDim, fontSize: 13, ...F.medium, fontVariant: ['tabular-nums'] },
  repeatBody: { marginLeft: 7, paddingLeft: 14, borderLeftWidth: 1, borderLeftColor: colors.hairline, marginTop: 4 },
  session: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 14 },
  dayCol: { width: 34 },
  day: { color: colors.textDim, fontSize: 13, ...F.semibold },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  sessionTitle: { flex: 1, color: colors.text, fontSize: 16, ...F.semibold },
  sessionMeta: { color: colors.textDim, fontSize: 13, ...F.regular, fontVariant: ['tabular-nums'] },
  restTitle: { color: colors.textDim, fontSize: 16, ...F.medium },
  statusCol: { width: 52, alignItems: 'flex-end', gap: 2 },
  statusText: { fontSize: 12, ...F.semibold },
});

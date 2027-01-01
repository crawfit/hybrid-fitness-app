import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { sessionSummaryText, stepAmount } from '@/components/run/RunBits';
import { Button, Card, Field, Icon, Row, Screen, Segmented, Stat, Txt } from '@/components/ui';
import type { AssignedRun, RunLap, RunSplit, RunType } from '@/data';
import { formatDay, today } from '@/lib/dates';
import { formatDuration, formatPace, paceFrom, parseDuration, uid as makeId } from '@/lib/format';
import { ASSIGNABLE_RUN_TYPES, RUN_TYPE_META, flattenSteps, hasReps, reviewSplits, sessionItems, stepDistanceM, stepTarget } from '@/lib/runs';
import { mutate, useQuery, useUserId } from '@/state';
import { colors, F, spacing } from '@/theme';

/**
 * Manual run log (the run itself is recorded on the Apple Watch). `?assigned=<id>` links it to
 * a planned session. The run is dated today, or the session's day when that has already come:
 * a session planned for later in the week is never completed early. Instead the run counts for
 * today's session (if there is one) or as an extra run, and the later session stays planned.
 * Optional splits: per-km for easy / long / tempo runs, rep times (laps) for rep sessions; both
 * use the shapes an Apple Health / Strava import will fill later.
 */
export default function RunLogScreen() {
  const { assigned } = useLocalSearchParams<{ assigned?: string }>();
  const uid = useUserId();
  const t = today();
  const { data } = useQuery(
    async (r) => {
      const plan = assigned ? await r.getAssignedRun(assigned) : null;
      const todays = (await r.listAssignedRuns(uid, t, t)).find((a) => !a.completedRunId) ?? null;
      return { plan, todays };
    },
    [assigned, uid, t],
  );
  const plan = data?.plan ?? null;
  const future = !!plan && plan.date > t;
  const [countFor, setCountFor] = useState<'today' | 'extra'>('today');
  /** the session this run completes (never a future one) */
  const linked: AssignedRun | null = future ? (countFor === 'today' ? (data?.todays ?? null) : null) : plan;

  const [type, setType] = useState<RunType>('easy');
  const [km, setKm] = useState('');
  const [time, setTime] = useState('');
  const [hr, setHr] = useState('');
  const [notes, setNotes] = useState('');
  const [withSplits, setWithSplits] = useState(false);
  const [splits, setSplits] = useState<string[]>([]);
  const [err, setErr] = useState('');

  useEffect(() => {
    const s = linked ?? plan;
    if (s) {
      setType(s.type);
      setKm(String(s.targetKm));
    }
  }, [linked?.id, plan?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const items = linked ? sessionItems(linked) : null;
  const repMode = hasReps(items);
  const dist = parseFloat(km.replace(',', '.'));

  // rep sessions: one row per work rep; otherwise one row per km (the last covers the remainder)
  const reps = repMode && items ? flattenSteps(items).filter((s) => s.kind === 'interval') : [];
  const rows = repMode ? reps.map((s) => Math.round(stepDistanceM(s))) : dist > 0 ? Array.from({ length: Math.min(60, Math.ceil(dist - 0.05)) }, (_, i) => Math.round(Math.min(1, dist - i) * 1000)) : [];
  const secs = rows.map((_, i) => parseDuration(splits[i] ?? ''));
  const complete = withSplits && rows.length > 0 && secs.every((s) => s > 0);
  const typed = parseDuration(time);
  const dur = typed > 0 ? typed : complete && !repMode ? secs.reduce((n, s) => n + s, 0) : NaN;
  const pace = dist > 0 && dur > 0 ? paceFrom(dist, dur) : 0;

  const builtSplits: RunSplit[] | undefined = complete && !repMode ? rows.map((m, i) => ({ index: i + 1, distanceM: m, durationSec: secs[i] })) : undefined;
  const builtLaps: RunLap[] | undefined = complete && repMode ? reps.map((s, i) => ({ index: i + 1, distanceM: rows[i], durationSec: secs[i], stepId: s.id, rep: s.rep })) : undefined;
  const kmTargets = !repMode && items && rows.length ? reviewSplits({ splits: rows.map((m, i) => ({ index: i + 1, distanceM: m, durationSec: 0 })) }, items) : [];

  const save = async () => {
    if (!(dist > 0)) return setErr('Enter a distance in km.');
    if (withSplits && !complete && secs.some((s) => s > 0)) return setErr(`Fill in every ${repMode ? 'rep' : 'split'} (m:ss) or turn them off.`);
    if (!(dur > 0)) return setErr('Enter a time like 32:15 or 1:05:30.');
    const id = makeId('rl');
    await mutate((r) =>
      r.saveRunLog({
        id,
        clientId: uid,
        assignedId: linked?.id,
        date: linked && linked.date <= t ? linked.date : t,
        type,
        distanceKm: Math.round(dist * 100) / 100,
        durationSec: dur,
        avgHr: parseInt(hr, 10) || undefined,
        notes: notes || undefined,
        splits: builtSplits,
        laps: builtLaps,
        source: 'manual',
      }),
    );
    router.replace(`/run-summary?log=${id}`);
  };

  return (
    <Screen stackTitle={plan ? 'Log this run' : 'Log a run'}>
      {plan ? (
        <Card>
          <Txt v="caption">{future ? `Planned for ${formatDay(plan.date)}` : 'Planned'}</Txt>
          <Txt v="h2">{plan.title ?? `${RUN_TYPE_META[plan.type].label} run`}</Txt>
          <Txt v="small">{sessionSummaryText(plan)}</Txt>
        </Card>
      ) : (
        <Segmented value={type} onChange={setType} options={ASSIGNABLE_RUN_TYPES.map((r) => ({ value: r, label: RUN_TYPE_META[r].label.split(' ')[0] }))} />
      )}

      {future ? (
        <View style={{ gap: spacing.sm }}>
          <Row gap={8} style={{ alignItems: 'flex-start', paddingHorizontal: 2 }}>
            <Icon name="calendar-outline" size={16} color={colors.textDim} />
            <Text style={styles.note}>
              {`This session is planned for ${formatDay(plan!.date).split(' ')[0]}. A run logged now is dated today, and ${formatDay(plan!.date).split(' ')[0]}'s session stays planned.`}
            </Text>
          </Row>
          {data?.todays ? (
            <Text style={styles.ask}>Which session does this run count for?</Text>
          ) : null}
          {data?.todays ? (
            <Segmented
              value={countFor}
              onChange={setCountFor}
              options={[
                { value: 'today', label: `Today's ${(data.todays.title ?? RUN_TYPE_META[data.todays.type].label).toLowerCase()}` },
                { value: 'extra', label: 'Extra run' },
              ]}
            />
          ) : null}
        </View>
      ) : null}

      <Row gap={spacing.md}>
        <Field label="Distance (km)" value={km} onChangeText={setKm} keyboardType="decimal-pad" placeholder="10.0" style={{ flex: 1 }} />
        <Field label="Time" value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" placeholder={complete && !repMode ? formatDuration(dur) : 'mm:ss'} style={{ flex: 1 }} />
      </Row>
      <Row gap={spacing.md}>
        <Field label="Avg HR (bpm)" value={hr} onChangeText={setHr} keyboardType="number-pad" placeholder="optional" style={{ flex: 1 }} />
        <Card style={{ flex: 1, padding: spacing.md }}>
          <Stat label="Avg pace" value={formatPace(pace)} unit="/km" />
        </Card>
      </Row>

      {/* the whole row toggles, not just the switch */}
      <Pressable onPress={() => setWithSplits(!withSplits)} accessibilityRole="switch" accessibilityState={{ checked: withSplits }} style={({ pressed }) => [styles.toggle, pressed && { opacity: 0.8 }]}>
        <Icon name="stopwatch-outline" size={22} color={colors.text} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.toggleLabel}>{repMode ? 'Rep times' : 'Per-km splits'}</Text>
          <Text style={styles.toggleHint}>{repMode ? 'From your watch laps: the time for each rep' : 'From your watch: the time for each km'}</Text>
        </View>
        <View pointerEvents="none">
          <Switch value={withSplits} trackColor={{ false: colors.fillHigh, true: colors.green }} thumbColor={colors.white} {...({ activeThumbColor: colors.white } as object)} />
        </View>
      </Pressable>

      {withSplits && rows.length ? (
        <View style={styles.group}>
          {rows.map((m, i) => {
            const rep = reps[i];
            const tg = rep ? stepTarget(rep) : kmTargets[i]?.target;
            const label = rep ? `Rep ${rep.rep ?? i + 1} · ${stepAmount(rep)}` : m < 1000 ? `Last ${m} m` : `Km ${i + 1}`;
            return (
              <View key={i} style={[styles.splitRow, i > 0 && styles.divider]}>
                <Text style={styles.km}>{rep ? rep.rep ?? i + 1 : m < 1000 ? `${(m / 1000).toFixed(1)}` : i + 1}</Text>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.splitLabel}>{label}</Text>
                  {tg?.minSec != null && tg.maxSec != null ? (
                    <Text style={styles.splitTarget} numberOfLines={1}>
                      {rep ? `${formatPace(tg.paceSec)} /km · ${formatDuration(((tg.paceSec ?? 0) * m) / 1000)} target` : `${tg.label} · ${formatPace(tg.minSec)}–${formatPace(tg.maxSec)} /km`}
                    </Text>
                  ) : null}
                </View>
                <TextInput
                  value={splits[i] ?? ''}
                  onChangeText={(v) => setSplits((s) => Object.assign([...s], { [i]: v }))}
                  placeholder="m:ss"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="numbers-and-punctuation"
                  accessibilityLabel={`${rep ? 'Rep' : 'Split'} ${i + 1} time`}
                  style={styles.input}
                />
              </View>
            );
          })}
        </View>
      ) : withSplits ? (
        <Txt v="small">Enter the distance first.</Txt>
      ) : null}

      <Field label="Notes" value={notes} onChangeText={setNotes} placeholder="How did it feel?" multiline style={{ minHeight: 80, textAlignVertical: 'top' }} />
      {err ? (
        <Txt v="small" color={colors.amber}>
          {err}
        </Txt>
      ) : null}
      <Button label="Save run" onPress={save} style={{ minHeight: 54 }} />
      <Txt v="caption" style={{ textAlign: 'center' }}>
        Apple Health sync will fill this in automatically in a later update.
      </Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  ask: { color: colors.text, fontSize: 13, ...F.medium, paddingHorizontal: 2, marginTop: 4 },
  note: { flex: 1, color: colors.textDim, fontSize: 13, lineHeight: 18, ...F.regular },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 64, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: colors.card, borderRadius: 16 },
  toggleLabel: { color: colors.text, fontSize: 16, ...F.medium },
  toggleHint: { color: colors.textDim, fontSize: 13, ...F.regular },
  group: { backgroundColor: colors.card, borderRadius: 16, paddingHorizontal: 16 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  splitRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 8, minHeight: 60 },
  km: { width: 28, color: colors.textDim, fontSize: 13, ...F.semibold, fontVariant: ['tabular-nums'] },
  splitLabel: { color: colors.text, fontSize: 16, ...F.medium },
  splitTarget: { color: colors.textDim, fontSize: 12, ...F.regular, fontVariant: ['tabular-nums'] },
  input: { width: 84, height: 44, borderRadius: 8, backgroundColor: colors.fill, color: colors.text, fontSize: 16, ...F.semibold, textAlign: 'center', fontVariant: ['tabular-nums'] },
});

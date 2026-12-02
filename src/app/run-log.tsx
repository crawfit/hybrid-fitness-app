import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { sessionSummaryText } from '@/components/run/RunBits';
import { Button, Card, Field, ListGroup, Row, Screen, Segmented, Stat, ToggleRow, Txt } from '@/components/ui';
import type { RunSplit, RunType } from '@/data';
import { today } from '@/lib/dates';
import { formatDuration, formatPace, paceFrom, parseDuration, uid as makeId } from '@/lib/format';
import { ASSIGNABLE_RUN_TYPES, RUN_TYPE_META, reviewSplits, sessionItems } from '@/lib/runs';
import { mutate, useQuery, useUserId } from '@/state';
import { colors, F, spacing } from '@/theme';

/**
 * Manual run log (the run itself is recorded on the Apple Watch). `?assigned=<id>` links it to
 * a planned session. Optional per-km splits are compared against the step targets on the summary.
 * Splits use the same RunSplit shape an Apple Health / Strava import will fill later.
 */
export default function RunLogScreen() {
  const { assigned } = useLocalSearchParams<{ assigned?: string }>();
  const uid = useUserId();
  const t = today();
  const { data: plan } = useQuery(async (r) => (assigned ? r.getAssignedRun(assigned) : null), [assigned]);

  const [type, setType] = useState<RunType>('easy');
  const [km, setKm] = useState('');
  const [time, setTime] = useState('');
  const [hr, setHr] = useState('');
  const [notes, setNotes] = useState('');
  const [withSplits, setWithSplits] = useState(false);
  const [splits, setSplits] = useState<string[]>([]);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (plan) {
      setType(plan.type);
      setKm(String(plan.targetKm));
    }
  }, [plan]);

  const dist = parseFloat(km.replace(',', '.'));
  // one row per km; the last row covers the remainder (e.g. 0.4 km)
  const rows = dist > 0 ? Array.from({ length: Math.min(60, Math.ceil(dist - 0.05)) }, (_, i) => Math.round(Math.min(1, dist - i) * 1000)) : [];
  const splitSecs = rows.map((_, i) => parseDuration(splits[i] ?? ''));
  const splitsComplete = withSplits && rows.length > 0 && splitSecs.every((s) => s > 0);
  const typed = parseDuration(time);
  const dur = typed > 0 ? typed : splitsComplete ? splitSecs.reduce((n, s) => n + s, 0) : NaN;
  const pace = dist > 0 && dur > 0 ? paceFrom(dist, dur) : 0;

  const builtSplits: RunSplit[] | undefined = splitsComplete ? rows.map((m, i) => ({ index: i + 1, distanceM: m, durationSec: splitSecs[i] })) : undefined;
  const targets = plan && rows.length ? reviewSplits({ splits: rows.map((m, i) => ({ index: i + 1, distanceM: m, durationSec: 0 })) }, sessionItems(plan)) : [];

  const save = async () => {
    if (!(dist > 0)) return setErr('Enter a distance in km.');
    if (withSplits && !splitsComplete && splitSecs.some((s) => s > 0)) return setErr('Fill in every split (mm:ss) or turn splits off.');
    if (!(dur > 0)) return setErr('Enter a time like 32:15 or 1:05:30.');
    const id = makeId('rl');
    await mutate((r) =>
      r.saveRunLog({
        id,
        clientId: uid,
        assignedId: plan?.id,
        date: plan && plan.date <= t ? plan.date : t,
        type,
        distanceKm: Math.round(dist * 100) / 100,
        durationSec: dur,
        avgHr: parseInt(hr, 10) || undefined,
        notes: notes || undefined,
        splits: builtSplits,
        source: 'manual',
      }),
    );
    router.replace(`/run-summary?log=${id}`);
  };

  return (
    <Screen stackTitle={plan ? 'Log this run' : 'Log a run'}>
      {plan ? (
        <Card>
          <Txt v="caption">Planned</Txt>
          <Txt v="h2">{plan.title ?? `${RUN_TYPE_META[plan.type].label} run`}</Txt>
          <Txt v="small">{sessionSummaryText(plan)}</Txt>
        </Card>
      ) : (
        <Segmented value={type} onChange={setType} options={ASSIGNABLE_RUN_TYPES.map((r) => ({ value: r, label: RUN_TYPE_META[r].label.split(' ')[0] }))} />
      )}
      <Row gap={spacing.md}>
        <Field label="Distance (km)" value={km} onChangeText={setKm} keyboardType="decimal-pad" placeholder="10.0" style={{ flex: 1 }} />
        <Field label="Time" value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" placeholder={splitsComplete ? formatDuration(dur) : 'mm:ss'} style={{ flex: 1 }} />
      </Row>
      <Row gap={spacing.md}>
        <Field label="Avg HR (bpm)" value={hr} onChangeText={setHr} keyboardType="number-pad" placeholder="optional" style={{ flex: 1 }} />
        <Card style={{ flex: 1, padding: spacing.md }}>
          <Stat label="Avg pace" value={formatPace(pace)} unit="/km" />
        </Card>
      </Row>

      <ListGroup>
        <ToggleRow label="Per-km splits" hint="From your watch: the time for each km" value={withSplits} onChange={setWithSplits} icon="stopwatch-outline" />
      </ListGroup>
      {withSplits && rows.length ? (
        <View style={styles.group}>
          {rows.map((m, i) => {
            const tg = targets[i]?.target;
            return (
              <View key={i} style={[styles.splitRow, i > 0 && styles.divider]}>
                <Text style={styles.km}>{m < 1000 ? `${(m / 1000).toFixed(1)}` : i + 1}</Text>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.splitLabel}>{m < 1000 ? `Last ${m} m` : `Km ${i + 1}`}</Text>
                  {tg?.minSec != null && tg.maxSec != null ? (
                    <Text style={styles.splitTarget} numberOfLines={1}>
                      {tg.label} · {formatPace(tg.minSec)}–{formatPace(tg.maxSec)} /km
                    </Text>
                  ) : null}
                </View>
                <TextInput
                  value={splits[i] ?? ''}
                  onChangeText={(v) => setSplits((s) => Object.assign([...s], { [i]: v }))}
                  placeholder="m:ss"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="numbers-and-punctuation"
                  accessibilityLabel={`Split ${i + 1} time`}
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
  group: { backgroundColor: colors.card, borderRadius: 16, paddingHorizontal: 16 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  splitRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 8, minHeight: 60 },
  km: { width: 28, color: colors.textDim, fontSize: 13, ...F.semibold, fontVariant: ['tabular-nums'] },
  splitLabel: { color: colors.text, fontSize: 16, ...F.medium },
  splitTarget: { color: colors.textDim, fontSize: 12, ...F.regular, fontVariant: ['tabular-nums'] },
  input: { width: 84, height: 44, borderRadius: 8, backgroundColor: colors.fill, color: colors.text, fontSize: 16, ...F.semibold, textAlign: 'center', fontVariant: ['tabular-nums'] },
});

import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button, Card, Field, Row, Screen, Segmented, Stat, Txt } from '@/components/ui';
import type { RunType } from '@/data';
import { addDays, today } from '@/lib/dates';
import { formatPace, paceFrom, parseDuration, uid as makeId } from '@/lib/format';
import { RUN_TYPES, RUN_TYPE_META } from '@/lib/runs';
import { mutate, useQuery, useUserId } from '@/state';
import { colors, spacing } from '@/theme';

/** Manual run log. `?assigned=<id>` links the run to a coach-assigned session. */
export default function RunLogScreen() {
  const { assigned } = useLocalSearchParams<{ assigned?: string }>();
  const uid = useUserId();
  const t = today();
  const { data: plan } = useQuery(async (r) => (assigned ? (await r.listAssignedRuns(uid, addDays(t, -14), addDays(t, 14))).find((a) => a.id === assigned) ?? null : null), [assigned, uid]);

  const [type, setType] = useState<RunType>('easy');
  const [km, setKm] = useState('');
  const [time, setTime] = useState('');
  const [hr, setHr] = useState('');
  const [notes, setNotes] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (plan) {
      setType(plan.type);
      setKm(String(plan.targetKm));
    }
  }, [plan]);

  const dist = parseFloat(km.replace(',', '.'));
  const dur = parseDuration(time);
  const pace = dist > 0 && dur > 0 ? paceFrom(dist, dur) : 0;

  const save = async () => {
    if (!(dist > 0)) return setErr('Enter a distance in km.');
    if (!(dur > 0)) return setErr('Enter a time like 32:15 or 1:05:30.');
    await mutate((r) =>
      r.saveRunLog({
        id: makeId('rl'),
        clientId: uid,
        assignedId: plan?.id,
        date: plan && plan.date <= t ? plan.date : t,
        type,
        distanceKm: Math.round(dist * 100) / 100,
        durationSec: dur,
        avgHr: parseInt(hr, 10) || undefined,
        notes: notes || undefined,
      }),
    );
    router.back();
  };

  return (
    <Screen stackTitle={plan ? 'Log assigned run' : 'Log a run'}>
      {plan ? (
        <Card accent>
          <Txt v="label" color={colors.red}>Coach target</Txt>
          <Txt v="h2">
            {RUN_TYPE_META[plan.type].label} · {plan.targetKm} km @ {formatPace(plan.targetPaceSec)}/km
          </Txt>
          {plan.notes ? <Txt v="small">{plan.notes}</Txt> : null}
        </Card>
      ) : null}
      <Segmented value={type} onChange={setType} options={RUN_TYPES.slice(0, 4).map((r) => ({ value: r, label: RUN_TYPE_META[r].label }))} />
      <Row gap={spacing.md}>
        <Field label="Distance (km)" value={km} onChangeText={setKm} keyboardType="decimal-pad" placeholder="10.0" style={{ flex: 1 }} />
        <Field label="Time" value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" placeholder="mm:ss" style={{ flex: 1 }} />
      </Row>
      <Row gap={spacing.md}>
        <Field label="Avg HR (bpm)" value={hr} onChangeText={setHr} keyboardType="number-pad" placeholder="optional" style={{ flex: 1 }} />
        <Card style={{ flex: 1, padding: spacing.md }}>
          <Stat label="Pace" value={formatPace(pace)} unit="/km" color={colors.red} />
        </Card>
      </Row>
      <Field label="Notes" value={notes} onChangeText={setNotes} placeholder="How did it feel?" multiline style={{ minHeight: 80, textAlignVertical: 'top' }} />
      {err ? <Txt v="small" color={colors.redBright}>{err}</Txt> : null}
      <Button label="Save run" icon="checkmark" onPress={save} />
      <Txt v="small" style={{ textAlign: 'center' }}>Strava / Apple Health / Garmin sync is on the roadmap.</Txt>
    </Screen>
  );
}

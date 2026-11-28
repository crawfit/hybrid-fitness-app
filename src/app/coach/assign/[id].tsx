import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Field, Icon, IconButton, Loading, Pill, Row, Screen, Section, Segmented, Txt } from '@/components/ui';
import type { RunType } from '@/data';
import { addDays, dowShort, formatShort, relativeDay, startOfWeek, today } from '@/lib/dates';
import { formatPace, parseDuration } from '@/lib/format';
import { RUN_TYPES, RUN_TYPE_META } from '@/lib/runs';
import { mutate, useQuery } from '@/state';
import { colors, font, fontFamily, radius, spacing, outline } from '@/theme';

type Tab = 'program' | 'runs' | 'macros';
const TABS: Tab[] = ['program', 'runs', 'macros'];

/** Coach assignment screen. `?tab=program|runs|macros` selects the initial tab ("Edit macros" deep-links to macros). */
export default function Assign() {
  const { id, tab: tabParam } = useLocalSearchParams<{ id: string; tab?: string }>();
  const initial: Tab = TABS.includes(tabParam as Tab) ? (tabParam as Tab) : 'program';
  const [tab, setTab] = useState<Tab>(initial);
  useEffect(() => setTab(initial), [initial]);
  const { data: user } = useQuery((r) => r.getUser(id), [id]);

  return (
    <Screen stackTitle={user ? `Assign · ${user.name.split(' ')[0]}` : 'Assign'}>
      <Segmented
        value={tab}
        onChange={(t) => {
          setTab(t);
          router.setParams({ tab: t });
        }}
        options={[
          { value: 'program', label: 'Program' },
          { value: 'runs', label: 'Runs' },
          { value: 'macros', label: 'Macros' },
        ]}
      />
      {tab === 'program' ? <ProgramTab clientId={id} /> : tab === 'runs' ? <RunsTab clientId={id} /> : <MacrosTab clientId={id} />}
    </Screen>
  );
}

// ------------------------------------------------------------------ program
function ProgramTab({ clientId }: { clientId: string }) {
  const t = today();
  const nextMonday = addDays(startOfWeek(t), 7);
  const { data } = useQuery(async (r) => ({ programs: await r.listPrograms(), templates: await r.listTemplates(), upcoming: await r.listAssignedWorkouts(clientId, t, addDays(t, 13)) }), [clientId]);
  const [programId, setProgramId] = useState<string | null>(null);
  const [start, setStart] = useState(nextMonday);
  const [msg, setMsg] = useState('');
  const [single, setSingle] = useState<{ tpl: string; date: string }>({ tpl: '', date: t });
  if (!data) return <Loading />;
  const tplName = (id: string) => data.templates.find((x) => x.id === id)?.name ?? id;
  const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <View style={{ gap: spacing.lg }}>
      <Section title="Choose a program">
        {data.programs.map((p) => {
          const on = programId === p.id;
          return (
            <Card key={p.id} accent={on} onPress={() => setProgramId(p.id)} style={on ? { borderColor: colors.text } : undefined}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt v="h3" style={{ flex: 1 }}>{p.name}</Txt>
                <Icon name={on ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={on ? colors.red : colors.textMuted} />
              </Row>
              <Txt v="small">{p.description}</Txt>
              <Row gap={6} style={{ flexWrap: 'wrap' }}>
                <Pill label={`${p.weeks} weeks`} />
                {Object.entries(p.schedule).map(([d, tpl]) => (
                  <Pill key={d} label={`${DAY[Number(d)]} · ${tplName(tpl).split(' — ')[0]}`} />
                ))}
              </Row>
            </Card>
          );
        })}
      </Section>
      <Section title="Start date">
        <DateChips value={start} onChange={setStart} from={t} days={21} />
      </Section>
      <Button
        label="Assign program"
        disabled={!programId}
        onPress={async () => {
          const n = await mutate((r) => r.assignProgram(clientId, programId!, start));
          setMsg(`Assigned ${n} sessions starting ${formatShort(start)}. Client notified.`);
        }}
      />
      {msg ? <Txt v="small" color={colors.green}>{msg}</Txt> : null}

      <Section title="Or add a single workout">
        <Row gap={spacing.sm} style={{ flexWrap: 'wrap' }}>
          {data.templates.map((x) => (
            <Pressable key={x.id} onPress={() => setSingle((s) => ({ ...s, tpl: x.id }))} style={[styles.chip, single.tpl === x.id && styles.chipOn]}>
              <Text style={[styles.chipText, single.tpl === x.id && styles.chipTextOn]}>{x.name.split(' — ')[0]}</Text>
            </Pressable>
          ))}
        </Row>
        <DateChips value={single.date} onChange={(d) => setSingle((s) => ({ ...s, date: d }))} from={t} days={14} />
        <Button
          variant="secondary"
          label="Add workout"
          disabled={!single.tpl}
          onPress={async () => {
            await mutate((r) => r.assignWorkout({ id: `aw-${clientId}-${single.date}-${single.tpl}`, clientId, date: single.date, templateId: single.tpl }));
            setMsg(`Added ${tplName(single.tpl)} on ${formatShort(single.date)}.`);
          }}
        />
      </Section>

      <Section title="Next 14 days">
        <Card style={{ gap: spacing.sm }}>
          {data.upcoming.length === 0 ? <Txt v="small">Nothing scheduled.</Txt> : null}
          {data.upcoming.map((a) => (
            <Row key={a.id} style={{ justifyContent: 'space-between' }}>
              <Txt v="h3">{tplName(a.templateId)}</Txt>
              <Txt v="small">{relativeDay(a.date, t)}</Txt>
            </Row>
          ))}
        </Card>
      </Section>
    </View>
  );
}

// ------------------------------------------------------------------ runs
function RunsTab({ clientId }: { clientId: string }) {
  const t = today();
  const { data: upcoming } = useQuery((r) => r.listAssignedRuns(clientId, t, addDays(t, 20)), [clientId]);
  const [date, setDate] = useState(addDays(t, 1));
  const [type, setType] = useState<RunType>('easy');
  const [km, setKm] = useState('6');
  const [pace, setPace] = useState('5:45');
  const [notes, setNotes] = useState('');
  const [msg, setMsg] = useState('');
  if (!upcoming) return <Loading />;

  const save = async () => {
    const dist = parseFloat(km.replace(',', '.'));
    if (!(dist > 0)) return setMsg('Enter a distance.');
    const p = parseDuration(pace);
    await mutate((r) =>
      r.assignRun({ id: `ar-${clientId}-${date}-${Date.now().toString(36)}`, clientId, date, type, targetKm: dist, targetPaceSec: p > 0 ? p : undefined, notes: notes || undefined }),
    );
    setMsg(`Assigned ${RUN_TYPE_META[type].label.toLowerCase()} ${dist} km on ${formatShort(date)}.`);
    setNotes('');
  };

  return (
    <View style={{ gap: spacing.lg }}>
      <Section title="New run">
        <DateChips value={date} onChange={setDate} from={t} days={14} />
        <Segmented value={type} onChange={setType} options={RUN_TYPES.slice(0, 4).map((r) => ({ value: r, label: RUN_TYPE_META[r].label }))} />
        <Row gap={spacing.md}>
          <Field label="Distance (km)" value={km} onChangeText={setKm} keyboardType="decimal-pad" style={{ flex: 1 }} />
          <Field label="Target pace (/km)" value={pace} onChangeText={setPace} placeholder="5:30" style={{ flex: 1 }} />
        </Row>
        <Field label="Session notes" value={notes} onChangeText={setNotes} placeholder={RUN_TYPE_META[type].hint} multiline />
        <Button label="Assign run" onPress={save} />
        {msg ? <Txt v="small" color={colors.green}>{msg}</Txt> : null}
      </Section>
      <Section title="Upcoming runs">
        <Card style={{ gap: spacing.sm }}>
          {upcoming.length === 0 ? <Txt v="small">No runs scheduled.</Txt> : null}
          {upcoming.map((a) => (
            <Row key={a.id}>
              <Pill label={RUN_TYPE_META[a.type].label} color={RUN_TYPE_META[a.type].color} />
              <Txt v="h3" style={{ flex: 1 }}>
                {a.targetKm} km @ {formatPace(a.targetPaceSec)}
              </Txt>
              <Txt v="small">{relativeDay(a.date, t)}</Txt>
              {!a.completedRunId ? <IconButton name="trash-outline" size={18} color={colors.textMuted} onPress={() => mutate((r) => r.removeAssignedRun(a.id))} /> : null}
            </Row>
          ))}
        </Card>
      </Section>
    </View>
  );
}

// ------------------------------------------------------------------ macros
function MacrosTab({ clientId }: { clientId: string }) {
  const { data: current } = useQuery((r) => r.getMacroTargets(clientId), [clientId]);
  const [form, setForm] = useState({ kcal: '', p: '', c: '', f: '' });
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (current) setForm({ kcal: String(current.kcal), p: String(current.proteinG), c: String(current.carbsG), f: String(current.fatG) });
  }, [current]);
  if (current === undefined) return <Loading />;

  const n = (s: string) => Math.round(parseFloat(s) || 0);
  const fromMacros = n(form.p) * 4 + n(form.c) * 4 + n(form.f) * 9;
  const diff = n(form.kcal) - fromMacros;

  return (
    <View style={{ gap: spacing.lg }}>
      <Card>
        <Txt v="h3">Daily targets</Txt>
        <Field label="Calories (kcal)" value={form.kcal} onChangeText={(v) => setForm({ ...form, kcal: v })} keyboardType="number-pad" />
        <Row gap={spacing.sm}>
          <Field label="Protein g" value={form.p} onChangeText={(v) => setForm({ ...form, p: v })} keyboardType="number-pad" style={{ flex: 1 }} />
          <Field label="Carbs g" value={form.c} onChangeText={(v) => setForm({ ...form, c: v })} keyboardType="number-pad" style={{ flex: 1 }} />
          <Field label="Fat g" value={form.f} onChangeText={(v) => setForm({ ...form, f: v })} keyboardType="number-pad" style={{ flex: 1 }} />
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="small" color={Math.abs(diff) > 50 ? colors.amber : colors.textDim}>
            Macros = {fromMacros} kcal ({diff >= 0 ? '+' : ''}
            {diff} vs target)
          </Txt>
          <Button small variant="secondary" label="Use macro kcal" onPress={() => setForm({ ...form, kcal: String(fromMacros) })} />
        </Row>
      </Card>
      <Button
        label="Save macros"
        disabled={!n(form.kcal)}
        onPress={async () => {
          await mutate((r) => r.setMacroTargets({ clientId, kcal: n(form.kcal), proteinG: n(form.p), carbsG: n(form.c), fatG: n(form.f), updatedAt: new Date().toISOString() }));
          setMsg('Saved. Client notified.');
        }}
      />
      {msg ? <Txt v="small" color={colors.green}>{msg}</Txt> : null}
      {current ? <Txt v="small">Last updated {new Date(current.updatedAt).toLocaleDateString()}</Txt> : null}
    </View>
  );
}

// ------------------------------------------------------------------ shared
function DateChips({ value, onChange, from, days }: { value: string; onChange: (d: string) => void; from: string; days: number }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
      {Array.from({ length: days }, (_, i) => addDays(from, i)).map((d) => {
        const on = d === value;
        return (
          <Pressable key={d} onPress={() => onChange(d)} style={[styles.date, on && styles.chipOn]}>
            <Text style={[styles.dateDow, on && { color: colors.bg }]}>{dowShort(d)}</Text>
            <Text style={[styles.dateNum, on && { color: colors.bg }]}>{formatShort(d).split(' ')[0]}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chip: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.fill, ...outline },
  chipOn: { backgroundColor: colors.text, borderColor: colors.text },
  chipText: { color: colors.text, fontWeight: font.medium, fontSize: 14, fontFamily },
  chipTextOn: { color: colors.bg },
  date: { width: 50, paddingVertical: 8, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line },
  dateDow: { color: colors.textDim, fontWeight: font.medium, fontSize: 12, fontFamily },
  dateNum: { color: colors.text, fontWeight: font.semibold, fontSize: 18, fontFamily },
});

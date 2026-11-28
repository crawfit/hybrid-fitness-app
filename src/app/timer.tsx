import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Ring } from '@/components/charts';
import { Button, Card, Row, Screen, Segmented, Txt } from '@/components/ui';
import { formatDuration } from '@/lib/format';
import { useTicker } from '@/lib/useTicker';
import { colors, font, fontFamily, radius, spacing, outline } from '@/theme';

type Mode = 'interval' | 'rest';

interface Phase {
  kind: 'prep' | 'work' | 'rest' | 'done';
  round: number;
  sec: number;
}

function buildPhases(work: number, rest: number, rounds: number): Phase[] {
  const p: Phase[] = [{ kind: 'prep', round: 0, sec: 5 }];
  for (let r = 1; r <= rounds; r++) {
    p.push({ kind: 'work', round: r, sec: work });
    if (r < rounds && rest > 0) p.push({ kind: 'rest', round: r, sec: rest });
  }
  return p;
}

const PHASE_COLOR = { prep: colors.textDim, work: colors.red, rest: colors.text, done: colors.text };
const PHASE_LABEL = { prep: 'Get ready', work: 'Work', rest: 'Rest', done: 'Done' };

/** Interval timer (work/rest/rounds — EMOMs, run reps, Hyrox stations) + simple rest timer. */
export default function Timer() {
  const [mode, setMode] = useState<Mode>('interval');
  const [work, setWork] = useState(40);
  const [rest, setRest] = useState(20);
  const [rounds, setRounds] = useState(8);
  const [restPreset, setRestPreset] = useState(90);

  // running state: absolute start time + accumulated pause offset
  const [running, setRunning] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const pausedAcc = useRef(0);
  const pausedAt = useRef<number | null>(null);
  const now = useTicker(running, 100);

  const phases = mode === 'interval' ? buildPhases(work, rest, rounds) : [{ kind: 'rest' as const, round: 1, sec: restPreset }];
  const total = phases.reduce((s, p) => s + p.sec, 0);
  const elapsed = startedAt ? ((pausedAt.current ?? now) - startedAt - pausedAcc.current) / 1000 : 0;

  let acc = 0;
  let current: Phase = { kind: 'done', round: rounds, sec: 0 };
  let left = 0;
  for (const p of phases) {
    if (elapsed < acc + p.sec) {
      current = p;
      left = acc + p.sec - elapsed;
      break;
    }
    acc += p.sec;
  }
  const finished = startedAt != null && elapsed >= total;

  useEffect(() => {
    if (finished) setRunning(false);
  }, [finished]);

  const start = () => {
    if (startedAt == null || finished) {
      pausedAcc.current = 0;
      pausedAt.current = null;
      setStartedAt(Date.now());
    } else if (pausedAt.current) {
      pausedAcc.current += Date.now() - pausedAt.current;
      pausedAt.current = null;
    }
    setRunning(true);
  };
  const pause = () => {
    pausedAt.current = Date.now();
    setRunning(false);
  };
  const reset = () => {
    setRunning(false);
    setStartedAt(null);
    pausedAcc.current = 0;
    pausedAt.current = null;
  };

  const idle = startedAt == null;
  const kind = finished ? 'done' : idle ? 'work' : current.kind;
  const color = PHASE_COLOR[kind];
  const display = finished ? 0 : idle ? phases[mode === 'interval' ? 1 : 0].sec : left;
  const phaseTotal = idle || finished ? 1 : current.sec;

  return (
    <Screen stackTitle="Timer">
      <Segmented
        value={mode}
        onChange={(m) => {
          reset();
          setMode(m);
        }}
        options={[
          { value: 'interval', label: 'Interval' },
          { value: 'rest', label: 'Rest' },
        ]}
      />

      <View style={{ alignItems: 'center', gap: spacing.md, paddingVertical: spacing.lg }}>
        <Ring progress={idle ? 0 : finished ? 1 : 1 - left / phaseTotal} size={260} stroke={6} color={color}>
          <Txt v="label" color={idle ? colors.textDim : color}>{idle ? 'Ready' : PHASE_LABEL[kind]}</Txt>
          <Text style={[styles.big, { color: colors.text }]}>{formatDuration(Math.ceil(display))}</Text>
          {mode === 'interval' ? <Txt v="small">Round {Math.max(1, current.round)} of {rounds}</Txt> : null}
        </Ring>
        <Txt v="caption">Total {formatDuration(total)} · elapsed {formatDuration(Math.min(total, elapsed))}</Txt>
      </View>

      <Row gap={spacing.sm}>
        {running ? (
          <Button style={{ flex: 1 }} label="Pause" variant="secondary" onPress={pause} />
        ) : (
          <Button style={{ flex: 1 }} label={idle || finished ? 'Start' : 'Resume'} onPress={start} />
        )}
        <Button style={{ flex: 1 }} label="Reset" variant="secondary" onPress={reset} />
      </Row>

      {mode === 'interval' ? (
        <Card style={{ gap: spacing.lg }}>
          <Stepper label="Work" value={work} step={5} min={5} onChange={setWork} fmt={formatDuration} disabled={!idle} />
          <Stepper label="Rest" value={rest} step={5} min={0} onChange={setRest} fmt={formatDuration} disabled={!idle} />
          <Stepper label="Rounds" value={rounds} step={1} min={1} onChange={setRounds} disabled={!idle} />
        </Card>
      ) : (
        <Row gap={spacing.sm} style={{ flexWrap: 'wrap' }}>
          {[45, 60, 90, 120, 180, 240].map((s) => (
            <Pressable key={s} onPress={() => (reset(), setRestPreset(s))} style={[styles.preset, restPreset === s && styles.presetOn]}>
              <Text style={styles.presetText}>{formatDuration(s)}</Text>
            </Pressable>
          ))}
        </Row>
      )}
    </Screen>
  );
}

function Stepper({ label, value, step, min, onChange, fmt = String, disabled }: { label: string; value: number; step: number; min: number; onChange: (v: number) => void; fmt?: (n: number) => string; disabled?: boolean }) {
  return (
    <Row style={{ justifyContent: 'space-between', opacity: disabled ? 0.5 : 1 }}>
      <Txt v="body">{label}</Txt>
      <Row gap={spacing.md}>
        <Pressable disabled={disabled} onPress={() => onChange(Math.max(min, value - step))} style={styles.step}>
          <Text style={styles.stepText}>−</Text>
        </Pressable>
        <Text style={styles.stepVal}>{fmt(value)}</Text>
        <Pressable disabled={disabled} onPress={() => onChange(value + step)} style={styles.step}>
          <Text style={styles.stepText}>+</Text>
        </Pressable>
      </Row>
    </Row>
  );
}

const styles = StyleSheet.create({
  big: { fontSize: 64, fontWeight: font.semibold, fontVariant: ['tabular-nums'], letterSpacing: -1.5, fontFamily },
  step: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.fill, ...outline, alignItems: 'center', justifyContent: 'center' },
  stepText: { color: colors.text, fontSize: 20, fontWeight: font.medium, fontFamily },
  stepVal: { color: colors.text, fontSize: 17, fontWeight: font.semibold, minWidth: 56, textAlign: 'center', fontVariant: ['tabular-nums'], fontFamily },
  preset: { paddingVertical: 14, paddingHorizontal: 18, borderRadius: radius.md, backgroundColor: colors.card, ...outline, flexGrow: 1, flexBasis: '30%', alignItems: 'center' },
  presetOn: { borderColor: colors.red, borderWidth: 1.5 },
  presetText: { color: colors.text, fontWeight: font.semibold, fontSize: 16, fontFamily },
});

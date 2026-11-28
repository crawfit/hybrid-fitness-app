import { useState } from 'react';

import { CalendarGrid, LineChart } from './charts';
import { Card, IconButton, Loading, Row, Screen, Section, Segmented, Stat, Txt } from './ui';
import { addDays, formatShort, monthLabel, today } from '@/lib/dates';
import { round1 } from '@/lib/format';
import { HABITS_PER_DAY } from '@/lib/scoring';
import { useQuery } from '@/state';

/** Body-weight trend + habit calendar. Also reused by the coach via `clientId`. */
export function ProgressView({ clientId }: { clientId: string }) {
  const t = today();
  const [range, setRange] = useState<'30' | '90'>('30');
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const { data } = useQuery(
    async (r) => ({
      metrics: await r.listDailyMetrics(clientId, addDays(t, -Number(range) * 2), t),
      habits: await r.listHabitLogs(clientId, addDays(t, -400), t),
      workouts: await r.listWorkoutLogs(clientId),
      runs: await r.listRunLogs(clientId),
      user: await r.getUser(clientId),
    }),
    [clientId, range, t],
  );
  if (!data) return <Loading />;

  const cut = addDays(t, -Number(range));
  const weighed = data.metrics.filter((m) => m.weightKg != null);
  const weights = weighed.filter((m) => m.date >= cut).map((m) => ({ label: formatShort(m.date), value: m.weightKg! }));
  // previous period of the same length, for the teal comparison line
  const prior = weighed.filter((m) => m.date < cut).map((m) => ({ value: m.weightKg! }));
  const first = weights[0]?.value;
  const last = weights[weights.length - 1]?.value;
  const start = data.user?.startWeightKg;
  const habitMap = new Map(data.habits.map((h) => [h.date, h.completed.length]));

  const shift = (d: number) =>
    setYm(({ y, m }) => {
      const nm = m + d;
      return { y: y + Math.floor(nm / 12), m: ((nm % 12) + 12) % 12 };
    });

  return (
    <>
      <Card>
        <Row>
          <Stat label="Current" value={last ?? '–'} unit="kg" />
          <Stat label={`${range}d change`} value={first && last ? `${last - first > 0 ? '+' : ''}${round1(last - first)}` : '–'} unit="kg" />
          <Stat label="Since start" value={start && last ? `${last - start > 0 ? '+' : ''}${round1(last - start)}` : '–'} unit="kg" />
        </Row>
      </Card>
      <Section title="Body weight">
        <Segmented value={range} onChange={setRange} options={[{ value: '30', label: '30 days' }, { value: '90', label: '90 days' }]} />
        <Card>
          <LineChart data={weights} compare={prior.length > 1 ? prior : undefined} unit=" kg" legend={['This period', 'Previous period']} />
        </Card>
      </Section>
      <Section title="Non-negotiables">
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <IconButton name="chevron-back" onPress={() => shift(-1)} />
            <Txt v="h3">{monthLabel(ym.y, ym.m)}</Txt>
            <IconButton name="chevron-forward" onPress={() => shift(1)} />
          </Row>
          <CalendarGrid
            year={ym.y}
            month={ym.m}
            todayISO={t}
            status={(d) => {
              if (d > t) return 'future';
              const n = habitMap.get(d) ?? 0;
              return n >= HABITS_PER_DAY ? 'full' : n > 0 ? 'partial' : 'none';
            }}
          />
        </Card>
      </Section>
      <Card>
        <Row>
          <Stat label="Lifts" value={data.workouts.length} />
          <Stat label="Runs" value={data.runs.length} />
          <Stat label="Total km" value={Math.round(data.runs.reduce((s, r) => s + r.distanceKm, 0))} />
        </Row>
      </Card>
    </>
  );
}

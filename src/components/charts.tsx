import React, { useState } from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { colors, font, fontFamily, spacing, F } from '@/theme';
import { Txt } from './ui';

/** Circular progress ring. `progress` 0..1 (values >1 show full ring in bright red). */
export function Ring({
  progress,
  size = 72,
  stroke = 8,
  color = colors.red,
  children,
}: {
  progress: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.border} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - p)}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

export function MacroRings({
  totals,
  targets,
  size = 74,
}: {
  totals: { kcal: number; proteinG: number; carbsG: number; fatG: number };
  targets: { kcal: number; proteinG: number; carbsG: number; fatG: number };
  size?: number;
}) {
  const items = [
    { label: 'Calories', v: totals.kcal, t: targets.kcal, color: colors.kcal, unit: '' },
    { label: 'Protein', v: totals.proteinG, t: targets.proteinG, color: colors.protein, unit: 'g' },
    { label: 'Carbs', v: totals.carbsG, t: targets.carbsG, color: colors.carbs, unit: 'g' },
    { label: 'Fat', v: totals.fatG, t: targets.fatG, color: colors.fat, unit: 'g' },
  ];
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {items.map((i) => (
        <View key={i.label} style={{ alignItems: 'center', gap: 6 }}>
          <Ring progress={i.t ? i.v / i.t : 0} size={size} stroke={7} color={i.color}>
            <Text style={{ color: colors.text, ...F.bold, fontSize: 16 }}>{Math.round(i.v)}</Text>
            <Text style={{ color: colors.textDim, fontSize: 11, ...F.medium }}>/ {Math.round(i.t)}{i.unit}</Text>
          </Ring>
          <Txt v="caption">{i.label}</Txt>
        </View>
      ))}
    </View>
  );
}

export function ProgressBar({ progress, color = colors.red, height = 8 }: { progress: number; color?: string; height?: number }) {
  return (
    <View style={{ height, backgroundColor: colors.border, borderRadius: height, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(1, progress)) * 100}%`, height, backgroundColor: color, borderRadius: height }} />
    </View>
  );
}

function useWidth(initial = 300) {
  const [w, setW] = useState(initial);
  return { w, onLayout: (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width) };
}

/** Vertical bars with labels underneath. */
export function BarChart({
  data,
  height = 140,
  highlightLast = true,
  valueSuffix = '',
}: {
  data: { label: string; value: number }[];
  height?: number;
  highlightLast?: boolean;
  valueSuffix?: string;
}) {
  const { w, onLayout } = useWidth();
  const max = Math.max(1, ...data.map((d) => d.value));
  const gap = 4;
  const bw = Math.max(4, (w - gap * (data.length - 1)) / data.length);
  const chartH = height - 18;
  return (
    <View onLayout={onLayout}>
      <Svg width={w} height={height}>
        {data.map((d, i) => {
          const h = d.value > 0 ? Math.max(3, (d.value / max) * (chartH - 14)) : 2;
          const x = i * (bw + gap);
          const isLast = highlightLast && i === data.length - 1;
          return (
            <React.Fragment key={i}>
              <Rect x={x} y={chartH - h} width={bw} height={h} rx={3} fill={d.value > 0 ? (isLast ? colors.red : colors.chart) : colors.border} />
              {d.value > 0 && data.length <= 14 ? (
                <SvgText fontFamily={F.medium.fontFamily} x={x + bw / 2} y={chartH - h - 4} fontSize={10} fill={colors.textDim} textAnchor="middle">
                  {`${Math.round(d.value * 10) / 10}${valueSuffix}`}
                </SvgText>
              ) : null}
              <SvgText fontFamily={F.medium.fontFamily} x={x + bw / 2} y={height - 4} fontSize={10} fill={colors.textMuted} textAnchor="middle">
                {d.label}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
}

/** Simple line chart with min/max gridlines. */
/**
 * Line + area chart (Strava Progress style): current series in brand red with a
 * soft red area and point dots; optional comparison series in performance teal.
 */
export function LineChart({
  data,
  compare,
  height = 160,
  unit = '',
  dots = true,
  legend,
}: {
  data: { label: string; value: number }[];
  compare?: { value: number }[];
  height?: number;
  unit?: string;
  dots?: boolean;
  legend?: [string, string];
}) {
  const { w, onLayout } = useWidth();
  if (data.length < 2) return <Txt v="small">Not enough data yet.</Txt>;
  const vals = data.map((d) => d.value);
  const cvals = (compare ?? []).map((d) => d.value);
  const all = [...vals, ...cvals];
  const min = Math.min(...all);
  const max = Math.max(...all);
  const pad = Math.max(0.5, (max - min) * 0.15);
  const lo = min - pad;
  const hi = max + pad;
  const padL = 36;
  const padB = 18;
  const iw = w - padL - 8;
  const ih = height - padB - 8;
  const x = (i: number, n = data.length) => padL + (i / (n - 1)) * iw;
  const y = (v: number) => 8 + (1 - (v - lo) / (hi - lo)) * ih;
  const d = data.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const area = `${d} L${x(data.length - 1)},${8 + ih} L${x(0)},${8 + ih} Z`;
  const cd = cvals.length > 1 ? cvals.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i, cvals.length).toFixed(1)},${y(v).toFixed(1)}`).join(' ') : null;
  const ticks = [hi - pad, (hi + lo) / 2, lo + pad];
  const labelEvery = Math.ceil(data.length / 5);
  const dotEvery = Math.max(1, Math.ceil(data.length / 12));
  return (
    <View onLayout={onLayout} style={{ gap: 8 }}>
      {legend ? (
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <LegendDot color={colors.red} label={legend[0]} />
          {cd ? <LegendDot color={colors.performance} label={legend[1]} /> : null}
        </View>
      ) : null}
      <Svg width={w} height={height}>
        {ticks.map((t, i) => (
          <React.Fragment key={i}>
            <Line x1={padL} x2={w - 8} y1={y(t)} y2={y(t)} stroke={colors.hairline} strokeWidth={1} />
            <SvgText fontFamily={F.medium.fontFamily} x={padL - 6} y={y(t) + 3} fontSize={10} fill={colors.textMuted} textAnchor="end">
              {`${t.toFixed(1)}`}
            </SvgText>
          </React.Fragment>
        ))}
        <Path d={area} fill={colors.red} opacity={0.18} />
        {cd ? <Path d={cd} stroke={colors.performance} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" /> : null}
        <Path d={d} stroke={colors.red} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        {dots
          ? data.map((p, i) =>
              i % dotEvery === 0 && i !== data.length - 1 ? <Circle key={i} cx={x(i)} cy={y(p.value)} r={3} fill={colors.bg} stroke={colors.red} strokeWidth={1.8} /> : null,
            )
          : null}
        <Circle cx={x(data.length - 1)} cy={y(vals[vals.length - 1])} r={5.5} fill={colors.red} stroke={colors.bg} strokeWidth={2} />
        {data.map((p, i) =>
          (i % labelEvery === 0 && data.length - 1 - i >= labelEvery / 2) || i === data.length - 1 ? (
            <SvgText fontFamily={F.medium.fontFamily} key={i} x={x(i)} y={height - 4} fontSize={10} fill={colors.textMuted} textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}>
              {p.label}
            </SvgText>
          ) : null,
        )}
      </Svg>
      {unit ? null : null}
    </View>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
      <Txt v="caption">{label}</Txt>
    </View>
  );
}

/** Dot calendar for a month: each day coloured by status. */
export function CalendarGrid({
  year,
  month,
  status,
  todayISO,
}: {
  year: number;
  month: number; // 0-based
  status: (iso: string) => 'full' | 'partial' | 'none' | 'future';
  todayISO: string;
}) {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7; // Monday start
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const iso = (d: number) => `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row' }}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <Text key={i} style={{ flex: 1, textAlign: 'center', color: colors.textMuted, ...F.medium, fontSize: 12 }}>
            {d}
          </Text>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={{ flexDirection: 'row' }}>
          {cells.slice(r * 7, r * 7 + 7).map((d, i) => {
            if (!d) return <View key={i} style={{ flex: 1, aspectRatio: 1 }} />;
            const s = status(iso(d));
            const bg = s === 'full' ? colors.red : 'transparent';
            const isToday = iso(d) === todayISO;
            return (
              <View key={i} style={{ flex: 1, aspectRatio: 1, padding: 3 }}>
                <View
                  style={{
                    flex: 1,
                    borderRadius: 999,
                    backgroundColor: bg,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: isToday ? 2 : s === 'partial' ? 1 : 0,
                    borderColor: isToday ? colors.text : colors.textDim,
                  }}>
                  <Text style={{ color: s === 'future' ? colors.textMuted : colors.text, ...F.semibold, fontSize: 13 }}>{d}</Text>
                </View>
              </View>
            );
          })}
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: spacing.lg, marginTop: 4 }}>
        <Legend color={colors.red} label="All 5 done" />
        <Legend color={colors.textDim} label="Partial" hollow />
      </View>
    </View>
  );
}

function Legend({ color, label, hollow }: { color: string; label: string; hollow?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: hollow ? 'transparent' : color, borderWidth: hollow ? 1 : 0, borderColor: color }} />
      <Txt v="caption">{label}</Txt>
    </View>
  );
}

import type { RunType } from '@/data/types';
import { colors } from '@/theme';

export const RUN_TYPE_META: Record<RunType, { label: string; color: string; hint: string }> = {
  easy: { label: 'Easy', color: colors.text, hint: 'Zone 2, conversational' },
  threshold: { label: 'Threshold', color: colors.fat, hint: 'Comfortably hard, ~1h race pace' },
  long: { label: 'Long', color: colors.textDim, hint: 'Aerobic endurance, fuel it' },
  intervals: { label: 'Intervals', color: colors.effort, hint: 'Short reps, full focus' },
  race: { label: 'Race', color: colors.fat, hint: 'Send it' },
};

export const RUN_TYPES = Object.keys(RUN_TYPE_META) as RunType[];

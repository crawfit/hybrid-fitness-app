import { MuscleFigureTile } from '../covers';

/** Rounded-square exercise thumbnail: body figure with the worked muscle in red (no third-party artwork). */
export function ExerciseThumb({ muscle, size = 36 }: { muscle?: string; size?: number }) {
  return <MuscleFigureTile muscle={muscle} size={size} />;
}

import type { Dot, LaneId, LaneTotals, RaceMode } from '../src/lib/types';
import measured from './runs.json';

/** One lane of a run: `first` has one letter per question, x for the broken provider and o for a working one. */
interface Measured {
  first: string;
  ms: number[];
  calls: number[];
  /** Questions that got no answer. */
  missed: number[];
  check: number | null;
  totals: LaneTotals;
}

// Four runs of the real server, 31 December 2026, one per kind of failure.
const RUNS: Record<RaceMode, Record<LaneId, Measured>> = measured;

export interface LaneRun {
  dots: Dot[];
  check: number | null;
  totals: LaneTotals;
}

export function runLane(mode: RaceMode, lane: LaneId): LaneRun {
  const { first, ms, calls, missed, check, totals } = RUNS[mode][lane];
  const dots = ms.map(
    (wait, index): Dot => ({
      lane,
      i: index + 1,
      first: first[index] === 'x' ? 'broken' : 'healthy',
      ms: wait,
      brokenCalls: calls[index] ?? 0,
      answered: !missed.includes(index + 1),
    }),
  );
  return { dots, check, totals };
}

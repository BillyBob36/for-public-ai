import type { Dot, LaneId, LaneTotals, RaceEvent, RaceMode } from './types';

/** `waiting`: another visitor's test has the router, ours starts when it is free. */
export type RaceStatus = 'idle' | 'running' | 'waiting' | 'done' | 'busy' | 'failed';

export interface LaneState {
  dots: (Dot | null)[];
  brokenCalls: number;
  /** The providers were tested right after this question. */
  check: number | null;
  totals: LaneTotals | null;
}

export interface RaceState {
  mode: RaceMode;
  status: RaceStatus;
  lanes: Record<LaneId, LaneState>;
  message: string;
}

const emptyLane = (n: number): LaneState => ({
  dots: Array<Dot | null>(n).fill(null),
  brokenCalls: 0,
  check: null,
  totals: null,
});

export function emptyRace(mode: RaceMode, status: RaceStatus = 'idle', n = 40): RaceState {
  return { mode, status, lanes: { now: emptyLane(n), fixed: emptyLane(n) }, message: '' };
}

export function applyRaceEvent(state: RaceState, event: RaceEvent): RaceState {
  if (state.status !== 'running' && state.status !== 'waiting') return state;
  switch (event.type) {
    case 'start':
      return emptyRace(state.mode, 'running', event.n);
    case 'dot': {
      const { dot } = event;
      const lane = state.lanes[dot.lane];
      if (!lane || dot.i < 1 || dot.i > lane.dots.length) return state;
      const dots = lane.dots.slice();
      dots[dot.i - 1] = dot;
      // Dots may land out of order: the count of lost calls never goes back down.
      const brokenCalls = Math.max(lane.brokenCalls, dot.brokenCalls);
      return { ...state, lanes: { ...state.lanes, [dot.lane]: { ...lane, dots, brokenCalls } } };
    }
    case 'check': {
      const lane = state.lanes[event.lane];
      if (!lane || event.i < 1 || event.i >= lane.dots.length) return state;
      return { ...state, lanes: { ...state.lanes, [event.lane]: { ...lane, check: event.i } } };
    }
    case 'end': {
      const close = (lane: LaneState, totals: LaneTotals): LaneState => ({
        ...lane,
        brokenCalls: totals.brokenCalls,
        totals,
      });
      return {
        ...state,
        status: 'done',
        lanes: { now: close(state.lanes.now, event.now), fixed: close(state.lanes.fixed, event.fixed) },
      };
    }
    case 'waiting':
      return { ...state, status: 'waiting' };
    case 'busy':
      return { ...emptyRace(state.mode, 'busy', state.lanes.now.dots.length), message: event.text };
    case 'failed':
      // Cut on the way: what already arrived stays in view.
      return { ...state, status: 'failed' };
  }
}

/** False when the run failed before the first question. */
export const hasStarted = ({ lanes }: RaceState): boolean =>
  [...lanes.now.dots, ...lanes.fixed.dots].some((dot) => dot !== null);

/** True when no question tried the broken provider first once the test had run. */
export const stopsAfterTest = ({ check, dots }: LaneState): boolean =>
  check !== null && dots.slice(check).every((dot) => dot?.first === 'healthy');

export interface LaneCount {
  asked: number;
  brokenFirst: number;
  healthyFirst: number;
  noAnswer: number;
}

/** What the marks of a lane say, as numbers, for the text summary. */
export function countLane(lane: LaneState): LaneCount {
  const asked = lane.dots.filter((dot) => dot !== null);
  const brokenFirst = asked.filter((dot) => dot.first === 'broken').length;
  const noAnswer = asked.filter((dot) => dot.answered === false).length;
  return { asked: asked.length, brokenFirst, healthyFirst: asked.length - brokenFirst, noAnswer };
}

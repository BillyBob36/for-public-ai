import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runLane } from '../mock/runs';
import { openRace, openRaceWhenFree } from '../src/lib/api';
import { applyRaceEvent, countLane, emptyRace, hasStarted, stopsAfterTest, type RaceState } from '../src/lib/race';
import type { Dot, LaneId, LaneTotals, RaceEvent, RaceMode } from '../src/lib/types';

const dot = (i: number, more: Partial<Dot> = {}): RaceEvent => ({
  type: 'dot',
  dot: { lane: 'fixed', i, first: 'healthy', ms: 70, brokenCalls: 0, answered: true, ...more },
});
const totals: LaneTotals = { brokenCalls: 4, noAnswer: 0, medianMs: 73, totalS: 4.6 };
const play = (events: RaceEvent[], from: RaceState = emptyRace('403', 'running')): RaceState =>
  events.reduce(applyRaceEvent, from);

/** A whole test, as the server tells it. */
function record(mode: RaceMode): RaceState {
  const lanes: LaneId[] = ['now', 'fixed'];
  const runs = lanes.map((id) => ({ id, ...runLane(mode, id) }));
  const events = runs.flatMap(({ id, dots, check }) =>
    dots.flatMap((item): RaceEvent[] => [
      { type: 'dot', dot: item },
      ...(item.i === check ? [{ type: 'check' as const, lane: id, i: item.i }] : []),
    ]),
  );
  return play([{ type: 'start', n: 40 }, ...events, { type: 'end', now: runs[0]!.totals, fixed: runs[1]!.totals }]);
}

describe('the two lanes', () => {
  it('fills 40 marks a lane in every test', () => {
    for (const mode of ['403', '401', '500', 'slow'] as const) {
      const { status, lanes } = record(mode);
      expect(status).toBe('done');
      for (const lane of [lanes.now, lanes.fixed]) {
        expect(countLane(lane).asked).toBe(40);
        expect(countLane(lane).noAnswer).toBe(lane.totals?.noAnswer);
      }
    }
  });

  it('marks the test after question 5, and sees that the broken provider is left alone from there', () => {
    const { now, fixed } = record('403').lanes;
    expect(now.check).toBeNull();
    expect(fixed.check).toBe(5);
    expect(stopsAfterTest(fixed)).toBe(true);
    expect(stopsAfterTest(play([dot(1), { type: 'check', lane: 'fixed', i: 1 }, dot(2, { first: 'broken' })]).lanes.fixed)).toBe(false);
  });

  it('counts a question that got no answer', () => {
    const { fixed } = play([dot(1), dot(2, { first: 'broken', answered: false })]).lanes;
    expect(countLane(fixed)).toEqual({ asked: 2, brokenFirst: 1, healthyFirst: 1, noAnswer: 1 });
  });

  it('never takes a lost call back when marks land out of order', () => {
    const { fixed } = play([dot(3, { brokenCalls: 2 }), dot(2, { brokenCalls: 1 })]).lanes;
    expect(fixed.brokenCalls).toBe(2);
  });

  it('ignores a mark or a lane it does not know', () => {
    const state = emptyRace('403', 'running');
    expect(play([dot(0), dot(41), dot(1, { lane: 'other' as LaneId })], state)).toBe(state);
  });

  it('keeps what arrived when the stream is cut', () => {
    const cut = play([dot(1), dot(2), { type: 'failed' }]);
    expect(cut.status).toBe('failed');
    expect(hasStarted(cut)).toBe(true);
    expect(countLane(cut.lanes.fixed).asked).toBe(2);
    expect(hasStarted(play([{ type: 'failed' }]))).toBe(false);
  });
});

describe('the connection', () => {
  class Source extends EventTarget {
    static opened: Source[] = [];
    closed = false;
    onerror: (() => void) | null = null;
    constructor(readonly url: string) {
      super();
      Source.opened.push(this);
    }
    close(): void {
      this.closed = true;
    }
    say(name: string, data: unknown): void {
      this.dispatchEvent(new MessageEvent(name, { data: JSON.stringify(data) }));
    }
  }
  let seen: string[];
  const listen = (event: RaceEvent): void => void seen.push(event.type);

  beforeEach(() => {
    seen = [];
    Source.opened = [];
    vi.useFakeTimers();
    vi.stubGlobal('EventSource', Source);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('says once that the stream was lost, and does not call back', () => {
    openRace('403', listen);
    const [source] = Source.opened;
    source!.say('start', { n: 40 });
    source!.say('something-new', {});
    source!.onerror?.();
    source!.onerror?.();
    expect(seen).toEqual(['start', 'failed']);
    expect(source!.closed).toBe(true);
    expect(Source.opened).toHaveLength(1);
  });

  it('gives up on a stream that goes quiet', () => {
    openRace('403', listen);
    Source.opened[0]!.say('start', { n: 40 });
    vi.advanceTimersByTime(60_000);
    expect(seen).toEqual(['start', 'failed']);
  });

  it('stops listening after the result', () => {
    openRace('403', listen);
    Source.opened[0]!.say('end', { now: totals, fixed: totals });
    Source.opened[0]!.onerror?.();
    vi.advanceTimersByTime(60_000);
    expect(seen).toEqual(['end']);
  });

  it('waits for its turn when another visitor is running a test', () => {
    openRaceWhenFree('500', listen);
    Source.opened[0]!.say('busy', { text: '' });
    vi.advanceTimersByTime(1200);
    Source.opened[1]!.say('busy', { text: '' });
    vi.advanceTimersByTime(1200);
    Source.opened[2]!.say('start', { n: 40 });
    expect(seen).toEqual(['waiting', 'start']);
  });
});

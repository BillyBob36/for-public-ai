import { parseChatEvent } from './chat';
import { readSse } from './sse';
import type { ChatEvent, ChatRequest, Config, Dot, LaneId, LaneTotals, RaceEvent, RaceMode } from './types';

export async function fetchConfig(base = ''): Promise<Config> {
  const response = await fetch(`${base}/api/config`, { headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error(`config: HTTP ${response.status}`);
  return (await response.json()) as Config;
}

/** Texts are left empty for problems found on this side: the page has its own words for them. */
const problem = (code: 'limit' | 'provider' | 'network'): ChatEvent => ({ type: 'error', text: '', code });

export async function* streamChat(request: ChatRequest, signal: AbortSignal, base = ''): AsyncGenerator<ChatEvent> {
  let finished = false;
  try {
    const response = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'text/event-stream' },
      body: JSON.stringify(request),
      signal,
    });
    if (!response.ok || !response.body) {
      yield problem(response.status === 429 ? 'limit' : 'provider');
      return;
    }
    for await (const message of readSse(response.body)) {
      const event = parseChatEvent(message);
      if (!event) continue;
      finished = event.type === 'done' || event.type === 'refused' || event.type === 'error';
      yield event;
      if (finished) return;
    }
  } catch {
    if (signal.aborted) return;
  }
  if (!finished && !signal.aborted) yield problem('network');
}

/** A run that says nothing for this long has lost its connection, even if nobody told the browser. */
const SILENCE = 20_000;

/** Opens a test run. The returned function closes it. EventSource must not reconnect: one click, one run. */
export function openRace(mode: RaceMode, onEvent: (event: RaceEvent) => void): () => void {
  const source = new EventSource(`/api/race?mode=${mode}`);
  let open = true;
  let silence: ReturnType<typeof setTimeout> | undefined;
  const close = (): void => {
    open = false;
    clearTimeout(silence);
    source.close();
  };
  /** The stream ended, or went quiet, before the result. */
  const lose = (): void => {
    if (!open) return;
    close();
    onEvent({ type: 'failed' });
  };
  const listen = (): void => {
    clearTimeout(silence);
    silence = setTimeout(lose, SILENCE);
  };
  const on = (name: string, toEvent: (data: never) => RaceEvent, last = false): void => {
    source.addEventListener(name, (raw) => {
      if (!open) return;
      if (last) close();
      else listen();
      onEvent(toEvent(JSON.parse((raw as MessageEvent<string>).data) as never));
    });
  };
  on('start', (data: { n: number }) => ({ type: 'start', n: data.n }));
  on('dot', (data: Dot) => ({ type: 'dot', dot: data }));
  on('check', (data: { lane: LaneId; i: number }) => ({ type: 'check', lane: data.lane, i: data.i }));
  on('end', (data: { now: LaneTotals; fixed: LaneTotals }) => ({ type: 'end', now: data.now, fixed: data.fixed }), true);
  on('busy', (data: { text: string }) => ({ type: 'busy', text: data.text }), true);
  source.onerror = lose;
  listen();
  return close;
}

/** The server runs one test at a time. This waits for its turn instead of sending the visitor away. */
export function openRaceWhenFree(
  mode: RaceMode,
  onEvent: (event: RaceEvent) => void,
  { open = openRace, every = 1200, tries = 12 } = {},
): () => void {
  let left = tries;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let close = (): void => {};
  const attempt = (): void => {
    close = open(mode, (event) => {
      if (event.type !== 'busy' || left <= 0) return onEvent(event);
      if (left === tries) onEvent({ type: 'waiting' });
      left -= 1;
      timer = setTimeout(attempt, every);
    });
  };
  attempt();
  return () => {
    clearTimeout(timer);
    close();
  };
}

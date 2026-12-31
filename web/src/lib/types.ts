// The contract with the server. See ../../mock for a stand-in that speaks it.

export interface Model {
  id: string;
  name: string;
  maker: string;
  country: string;
  countryName: string;
  swiss: boolean;
}

export interface Config {
  models: Model[];
  limits: { left: number; perHour: number };
  race: { litellm: string };
  /** False while the chat plays recordings. Then only the questions in `recorded` have an answer. */
  live: boolean;
  recorded: RecordedAnswer[];
}

/** A real answer, kept with its timings. */
export interface RecordedAnswer {
  model: string;
  lang: string;
  question: string;
  answer: string;
  /** What it says in English, when it is in another language. Translated for this page. */
  english?: string;
  /** Only the beginning was kept. The text stops at the end of a clause. */
  cut: boolean;
  label: Label;
  firstToken: number;
  seconds: number;
  /** Day of the recording: 2026-12-30. */
  date: string;
  /** The same question before a fix, when there was one. */
  before?: { opening: string; firstUsefulWord: number; seconds: number; tokens: number };
}

export interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  model: string;
  messages: Message[];
  swissOnly: boolean;
}

/** Where an answer ran. Arrives before the first word. */
export interface Label {
  model: string;
  provider: string;
  country: string;
  countryName: string;
}

export type ErrorCode = 'limit' | 'provider' | 'network';

export type ChatEvent =
  | { type: 'label'; label: Label }
  | { type: 'token'; text: string }
  | { type: 'done'; seconds: number; firstToken: number }
  | { type: 'refused'; text: string }
  | { type: 'error'; text: string; code: ErrorCode };

export type RaceMode = '403' | '401' | '500' | 'slow';
export type LaneId = 'now' | 'fixed';

export interface Dot {
  lane: LaneId;
  i: number;
  first: 'broken' | 'healthy';
  ms: number;
  brokenCalls: number;
  /** False when every retry of this question landed on the broken provider. */
  answered: boolean;
}

export interface LaneTotals {
  brokenCalls: number;
  noAnswer: number;
  medianMs: number;
  totalS: number;
}

export type RaceEvent =
  | { type: 'start'; n: number }
  | { type: 'dot'; dot: Dot }
  /** The providers behind this lane were tested, right after question `i`. */
  | { type: 'check'; lane: LaneId; i: number }
  | { type: 'end'; now: LaneTotals; fixed: LaneTotals }
  | { type: 'busy'; text: string }
  | { type: 'waiting' }
  | { type: 'failed' };

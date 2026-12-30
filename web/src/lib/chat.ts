import type { SseMessage } from './sse';
import type { ChatEvent, ErrorCode, Label, Message, Model } from './types';

export type TurnStatus = 'waiting' | 'answering' | 'done' | 'stopped' | 'refused' | 'failed';

/** One question and everything that came back for it. */
export interface Turn {
  id: number;
  question: string;
  lang: string | null;
  modelId: string;
  modelName: string;
  swissOnly: boolean;
  /** Played back from a recording. */
  recorded: boolean;
  status: TurnStatus;
  answer: string;
  label: Label | null;
  seconds: number | null;
  notice: { text: string; code: ErrorCode | null } | null;
}

export function newTurn(
  id: number,
  question: string,
  lang: string | null,
  model: Model,
  swissOnly: boolean,
  recorded = false,
): Turn {
  return {
    id,
    question,
    lang,
    modelId: model.id,
    modelName: model.name,
    swissOnly,
    recorded,
    status: 'waiting',
    answer: '',
    label: null,
    seconds: null,
    notice: null,
  };
}

export const isOver = (status: TurnStatus): boolean => status !== 'waiting' && status !== 'answering';

export function applyChatEvent(turn: Turn, event: ChatEvent): Turn {
  if (isOver(turn.status)) return turn;
  switch (event.type) {
    case 'label':
      return { ...turn, label: event.label };
    case 'token':
      return { ...turn, status: 'answering', answer: turn.answer + event.text };
    case 'done':
      return { ...turn, status: 'done', seconds: event.seconds };
    case 'refused':
      // Nothing was sent, so there is no answer and no label to show.
      return { ...turn, status: 'refused', answer: '', label: null, notice: { text: event.text, code: null } };
    case 'error':
      return { ...turn, status: 'failed', notice: { text: event.text, code: event.code } };
  }
}

export function stopTurn(turn: Turn, seconds: number): Turn {
  return isOver(turn.status) ? turn : { ...turn, status: 'stopped', seconds };
}

/** Earlier exchanges that really happened, then the new question. */
export function historyFor(turns: readonly Turn[], question: string, max = 10): Message[] {
  const past = turns
    .filter((turn) => (turn.status === 'done' || turn.status === 'stopped') && turn.answer.trim() !== '')
    .flatMap((turn): Message[] => [
      { role: 'user', content: turn.question },
      { role: 'assistant', content: turn.answer },
    ]);
  // An even number of past messages, so the history always starts with a question.
  const keep = Math.max(0, Math.floor((max - 1) / 2) * 2);
  return [...(keep ? past.slice(-keep) : []), { role: 'user', content: question }];
}

const ERROR_CODES: readonly string[] = ['limit', 'provider', 'network'];

export function parseChatEvent(message: SseMessage): ChatEvent | null {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(message.data) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object') return null;
  const text = (key: string): string => (typeof data[key] === 'string' ? (data[key] as string) : '');
  const number = (key: string): number => (typeof data[key] === 'number' ? (data[key] as number) : 0);
  switch (message.event) {
    case 'label':
      return {
        type: 'label',
        label: {
          model: text('model'),
          provider: text('provider'),
          country: text('country'),
          countryName: text('countryName'),
        },
      };
    case 'token':
      return { type: 'token', text: text('t') };
    case 'done':
      return { type: 'done', seconds: number('seconds'), firstToken: number('firstToken') };
    case 'refused':
      return { type: 'refused', text: text('text') };
    case 'error': {
      const code = text('code');
      return { type: 'error', text: text('text'), code: ERROR_CODES.includes(code) ? (code as ErrorCode) : 'provider' };
    }
    default:
      return null;
  }
}

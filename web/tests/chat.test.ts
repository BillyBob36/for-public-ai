import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApi, type Options } from '../mock/api';
import { recordedAnswers } from '../mock/recorded';
import { content } from '../src/content';
import { fetchConfig, streamChat } from '../src/lib/api';
import { applyChatEvent, historyFor, newTurn, stopTurn, type Turn } from '../src/lib/chat';
import type { Model } from '../src/lib/types';

const PORT = 4958;
const BASE = `http://127.0.0.1:${PORT}`;
const apertus = content.chat.models.find((model) => model.swiss)!;
const foreign = content.chat.models.find((model) => !model.swiss)!;

function useServer(options: Options): void {
  let server: Server;
  beforeAll(async () => {
    const api = createApi({ pace: 0, ...options });
    server = createServer((req, res) => {
      // The next block opens another server at the same address: no connection may outlive this one.
      res.setHeader('connection', 'close');
      void api(req, res);
    });
    await new Promise<void>((ready) => server.listen(PORT, '127.0.0.1', ready));
  });
  afterAll(async () => {
    server.closeAllConnections();
    await new Promise((closed) => server.close(closed));
  });
}

async function ask(model: Model, question: string, swissOnly = false): Promise<{ turn: Turn; order: string[] }> {
  let turn = newTurn(1, question, null, model, swissOnly);
  const order: string[] = [];
  const request = { model: model.id, messages: historyFor([], question), swissOnly };
  for await (const event of streamChat(request, new AbortController().signal, BASE)) {
    if (order.at(-1) !== event.type) order.push(event.type);
    turn = applyChatEvent(turn, event);
  }
  return { turn, order };
}

describe('recorded answers', () => {
  useServer({ live: false });

  it('has at least one recording for each model of the list', async () => {
    const { live, recorded } = await fetchConfig(BASE);
    expect(live).toBe(false);
    for (const { id } of content.chat.models) expect(recorded.some(({ model }) => model === id)).toBe(true);
  });

  it('plays a recording back: label first, then the words, then the time it took', async () => {
    const [recording] = recordedAnswers().filter(({ model }) => model === foreign.id);
    const { turn, order } = await ask(foreign, recording!.question);
    expect(order).toEqual(['label', 'token', 'done']);
    expect(turn).toMatchObject({
      status: 'done',
      answer: recording!.answer,
      label: recording!.label,
      seconds: recording!.seconds,
    });
  });

  it('refuses a model without a Swiss provider, and sends nothing', async () => {
    const [recording] = recordedAnswers().filter(({ model }) => model === foreign.id);
    const { turn, order } = await ask(foreign, recording!.question, true);
    expect(order).toEqual(['refused']);
    expect(turn).toMatchObject({ status: 'refused', answer: '', label: null });
    expect(turn.notice?.text).toContain('Your question was not sent.');
  });

  it('still answers with Apertus when only Swiss providers are allowed', async () => {
    const [recording] = recordedAnswers().filter(({ model }) => model === apertus.id);
    const { turn } = await ask(apertus, recording!.question, true);
    expect(turn.status).toBe('done');
    expect(turn.label?.country).toBe('CH');
  });

  it('has no answer for a question that was not recorded', async () => {
    const { turn } = await ask(apertus, 'What did you have for breakfast?');
    expect(turn).toMatchObject({ status: 'failed', answer: '', notice: { code: 'limit' } });
  });
});

describe('free chat', () => {
  useServer({ live: true, limit: 2, pace: 0.2 });

  it('keeps the words that came before a cut connection', async () => {
    const { turn } = await ask(apertus, '/network');
    expect(turn).toMatchObject({ status: 'failed', notice: { code: 'network' } });
    expect(turn.answer).not.toBe('');
  });

  it('answers a free question, then says so when the hourly limit is reached', async () => {
    expect((await ask(apertus, 'Hello')).turn.status).toBe('done');
    const { turn } = await ask(apertus, 'Hello again');
    expect(turn).toMatchObject({ status: 'failed', notice: { code: 'limit' } });
    expect((await fetchConfig(BASE)).limits.left).toBe(0);
  });
});

describe('a turn', () => {
  const answered = (id: number): Turn => ({ ...newTurn(id, `q${id}`, null, apertus, false), status: 'done', answer: `a${id}` });

  it('ignores what arrives after a stop', () => {
    const stopped = stopTurn(newTurn(1, 'Hello', null, apertus, false), 1.2);
    expect(applyChatEvent(stopped, { type: 'token', text: 'late' })).toBe(stopped);
  });

  it('sends back only real exchanges, and always starts with a question', () => {
    const refused: Turn = { ...newTurn(9, 'never sent', null, foreign, true), status: 'refused' };
    const sent = historyFor([...Array.from({ length: 8 }, (_, index) => answered(index)), refused], 'next');
    expect(sent.length).toBeLessThanOrEqual(10);
    expect(sent[0]?.role).toBe('user');
    expect(sent.at(-1)).toEqual({ role: 'user', content: 'next' });
    expect(sent.some((message) => message.content === 'never sent')).toBe(false);
  });
});

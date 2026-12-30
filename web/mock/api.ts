import type { IncomingMessage, ServerResponse } from 'node:http';
import { content } from '../src/content';
import type { ChatRequest, Config, Label, LaneId, RaceMode } from '../src/lib/types';
import { recordedAnswers } from './recorded';
import { runLane } from './runs';

export interface Options {
  /** Questions allowed before the limit answer. */
  limit?: number;
  /** 1 is a realistic pace, 0 answers at once. */
  pace?: number;
  /** False plays the recorded answers, which is also how the real server starts. */
  live?: boolean;
}

type Send = (event: string, data: unknown) => void;

/** One answer with its timings, in seconds. */
interface Line {
  text: string;
  label: Label;
  labelAt: number;
  first: number;
  end: number;
}

const FREE_ANSWER =
  'This is the stand-in server, so every free question gets this same answer. The real one passes your words to the model you picked.';
/** Between two questions of the router test. */
const GAP = 80;
const MODES: readonly string[] = ['403', '401', '500', 'slow'];

export type Handler = (req: IncomingMessage, res: ServerResponse) => Promise<boolean>;

/** Speaks the same contract as the real server. Resolves to false when the address is not one of ours. */
export function createApi({ limit = 12, pace = 1, live = false }: Options = {}): Handler {
  let used = 0;
  let racing = false;
  /** The next router test loses its connection after this question. */
  let raceCut: number | null = null;

  const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms * pace));

  function json(res: ServerResponse, body: unknown): void {
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(body));
  }

  function openStream(res: ServerResponse): Send {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
    return (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  }

  async function readBody(req: IncomingMessage): Promise<ChatRequest> {
    const parts: Buffer[] = [];
    for await (const part of req) parts.push(part as Buffer);
    return JSON.parse(Buffer.concat(parts).toString('utf8')) as ChatRequest;
  }

  /** `cutAt`: the connection drops before this word. */
  async function speak(res: ServerResponse, send: Send, line: Line, cutAt = -1): Promise<void> {
    await sleep(line.labelAt * 1000);
    send('label', line.label);
    await sleep((line.first - line.labelAt) * 1000);
    const words = line.text.match(/\s*\S+/g) ?? [];
    for (const [index, word] of words.entries()) {
      if (index === cutAt) res.destroy();
      if (res.destroyed) return;
      send('token', { t: word });
      await sleep(((line.end - line.first) * 1000) / words.length);
    }
    send('done', { seconds: line.end, firstToken: line.first });
  }

  async function chat(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const { model: id, messages, swissOnly } = await readBody(req);
    const question = messages.at(-1)?.content ?? '';
    const model = content.chat.models.find((item) => item.id === id);
    const own = recordedAnswers().filter((item) => item.model === id);
    const recorded = own.find((item) => item.question === question);
    const send = openStream(res);

    if (!model || !own[0]) {
      send('error', { text: 'This page only offers the four models in the list.', code: 'limit' });
    } else if (swissOnly && !model.swiss) {
      await sleep(180);
      send('refused', { text: `No Swiss provider runs ${model.name}. Your question was not sent. Apertus is the Swiss option.` });
    } else if (!live) {
      if (recorded) {
        const { answer, label, firstToken, seconds } = recorded;
        await speak(res, send, { text: answer, label, labelAt: 0, first: firstToken, end: seconds });
      } else {
        send('error', { text: 'The live chat is off for now. Pick one of the recorded questions.', code: 'limit' });
      }
    } else if (used >= limit || question === '/limit') {
      send('error', {
        text: `You have used the ${limit} answers per hour this page allows. It runs on a small personal key.`,
        code: 'limit',
      });
    } else if (question === '/provider') {
      await sleep(600);
      send('error', { text: `${model.name} is not answering right now (HTTP 503). No other model took its place.`, code: 'provider' });
    } else {
      used += 1;
      const text = recorded?.answer ?? FREE_ANSWER;
      await speak(res, send, { text, label: own[0].label, labelAt: 0.35, first: 0.72, end: 1.64 }, question === '/network' ? 6 : -1);
    }
    res.end();
  }

  async function race(res: ServerResponse, mode: string): Promise<void> {
    const send = openStream(res);
    if (racing || !MODES.includes(mode)) {
      send('busy', { text: racing ? 'Another visitor is running a test. Try again in ten seconds.' : 'Unknown test.' });
      res.end();
      return;
    }
    racing = true;
    let left = false;
    res.on('close', () => (left = true));
    const cutAfter = raceCut;
    raceCut = null;
    const lane = async (id: LaneId) => {
      const { dots, check, totals } = runLane(mode as RaceMode, id);
      for (const dot of dots) {
        await sleep(dot.ms);
        if (dot.i === (cutAfter ?? -1) + 1) res.destroy();
        if (left || res.destroyed) break;
        send('dot', dot);
        if (dot.i === check) send('check', { lane: id, i: check });
        await sleep(GAP);
      }
      return totals;
    };
    try {
      send('start', { n: 40 });
      const [now, fixed] = await Promise.all([lane('now'), lane('fixed')]);
      if (!left && !res.destroyed) send('end', { now, fixed });
    } finally {
      racing = false;
      res.end();
    }
  }

  return async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    switch (url.pathname) {
      case '/api/config': {
        const config: Config = {
          models: content.chat.models,
          limits: { left: Math.max(0, limit - used), perHour: limit },
          race: { litellm: '1.108.35' },
          live,
          recorded: live ? [] : recordedAnswers(),
        };
        json(res, config);
        return true;
      }
      case '/api/chat':
        await chat(req, res);
        return true;
      case '/api/race':
        await race(res, url.searchParams.get('mode') ?? '');
        return true;
      // For trying things by hand: /api/mock/live?on=1 opens the free chat, /api/mock/reset gives the questions back,
      // /api/mock/cut?after=12 breaks the next router test after question 12.
      case '/api/mock/live':
        live = url.searchParams.get('on') === '1';
        json(res, { live });
        return true;
      case '/api/mock/cut':
        raceCut = Number(url.searchParams.get('after') ?? 12);
        json(res, { raceCut });
        return true;
      case '/api/mock/reset':
        used = 0;
        json(res, { ok: true });
        return true;
      default:
        return false;
    }
  };
}

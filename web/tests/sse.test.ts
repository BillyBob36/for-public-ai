import { describe, expect, it } from 'vitest';
import { readSse, SseParser, type SseMessage } from '../src/lib/sse';

const STREAM = 'event: label\ndata: {"country":"CH"}\n\n: still here\n\nevent: token\ndata: {"t":"Grüezi"}\n\n';
const MESSAGES: SseMessage[] = [
  { event: 'label', data: '{"country":"CH"}' },
  { event: 'token', data: '{"t":"Grüezi"}' },
];

const parse = (chunks: string[]): SseMessage[] => {
  const parser = new SseParser();
  return [...chunks.flatMap((chunk) => parser.push(chunk)), ...parser.end()];
};

describe('server-sent events', () => {
  it('reads the same messages wherever the network cuts the stream', () => {
    for (let cut = 0; cut <= STREAM.length; cut++) {
      expect(parse([STREAM.slice(0, cut), STREAM.slice(cut)])).toEqual(MESSAGES);
    }
  });

  it('accepts Windows line ends, even cut in the middle', () => {
    const windows = STREAM.replaceAll('\n', '\r\n');
    for (let cut = 0; cut <= windows.length; cut++) {
      expect(parse([windows.slice(0, cut), windows.slice(cut)])).toEqual(MESSAGES);
    }
  });

  it('joins several data lines, and keeps a last message without its blank line', () => {
    expect(parse(['data: one\ndata: two\n\nevent: done\ndata: 3'])).toEqual([
      { event: 'message', data: 'one\ntwo' },
      { event: 'done', data: '3' },
    ]);
  });

  it('does not break a letter that arrives in two pieces', async () => {
    const bytes = new TextEncoder().encode(STREAM);
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
        controller.close();
      },
    });
    const messages: SseMessage[] = [];
    for await (const message of readSse(body)) messages.push(message);
    expect(messages).toEqual(MESSAGES);
  });
});

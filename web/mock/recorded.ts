import { readFileSync } from 'node:fs';
import type { RecordedAnswer } from '../src/lib/types';

let answers: RecordedAnswer[] | null = null;

/** The real server's own file. Read on first use, so that a build never needs it. */
export function recordedAnswers(): RecordedAnswer[] {
  answers ??= JSON.parse(
    readFileSync(new URL('../../server/recorded.json', import.meta.url), 'utf8'),
  ) as RecordedAnswer[];
  return answers;
}

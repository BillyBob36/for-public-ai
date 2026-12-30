import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { recordedAnswers } from '../mock/recorded';
import Exchange from '../src/components/Exchange.svelte';
import { content } from '../src/content';
import { newTurn, type Turn } from '../src/lib/chat';
import type { Label } from '../src/lib/types';

const [apertus] = content.chat.models;

/** The answer as the page writes it, once it is complete. */
function html(label: Label): string {
  const turn: Turn = { ...newTurn(1, 'Hello', null, apertus, false, true), status: 'done', answer: 'Hi.', label, seconds: 2.3 };
  const nothing = (): void => {};
  const props = { turn, last: true, clock: 0, swissModel: null, onRetry: nothing, onAskSwiss: nothing, onAllowAll: nothing };
  return render(Exchange, { props }).body;
}

describe('the label under an answer', () => {
  it('shows the country as an oval and a name when a public page gives it', () => {
    const body = html({ model: 'Apertus 1.5 70B', provider: 'Phoeniqs', country: 'CH', countryName: 'Switzerland' });
    expect(body).toMatch(/<ellipse/);
    expect(body).toMatch(/run by Phoeniqs, Switzerland, in 2\.3\ss\./);
    expect(body).not.toContain(content.sign.unknown);
  });

  it('says so when no public page gives it, without an empty oval', () => {
    const body = html({ model: 'SEA-LION v5 27B', provider: 'AI Singapore', country: '', countryName: 'location unknown' });
    expect(body).not.toMatch(/<ellipse/);
    expect(body).toMatch(/run by AI Singapore, location unknown, in 2\.3\ss\./);
    expect(body).toContain(content.sign.unknown);
  });

  it('never gives the country of the maker as the place where an answer ran', () => {
    const unknown = recordedAnswers().filter(({ label }) => label.country === '');
    expect(unknown.map(({ label }) => label.model)).toEqual(expect.arrayContaining(['SEA-LION v5 27B', 'ALIA 40B']));
    for (const { label } of unknown) expect(html(label)).not.toMatch(/Singapore,? in|Spain/);
  });
});

import { render } from 'svelte/server';
import { afterEach, describe, expect, it } from 'vitest';
import App from '../src/App.svelte';
import { everything } from '../src/lib/everything.svelte';

const found = (body: string, pattern: RegExp): string[] => [...body.matchAll(pattern)].map((match) => match[1]!);

describe('links inside the page', () => {
  afterEach(() => {
    everything.open = false;
  });

  it('all lead somewhere once the long part is unfolded', () => {
    everything.open = true;
    const { body } = render(App);
    const places = found(body, /\sid="([^"]+)"/g);
    const links = found(body, /\shref="#([^"]+)"/g);
    expect(links.length).toBeGreaterThan(5);
    expect(links.filter((link) => !places.includes(link))).toEqual([]);
    expect(new Set(places).size).toBe(places.length);
  });

  it('keeps the long part folded until somebody asks', () => {
    const { body } = render(App);
    expect(body).toContain('id="everything"');
    for (const id of ['race', 'repairs', 'plan', 'posting']) expect(body).not.toContain(`id="${id}"`);
  });
});

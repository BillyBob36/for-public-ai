import { afterEach, describe, expect, it, vi } from 'vitest';
import { recordedAnswers } from '../mock/recorded';
import { isEnglish, wantsVoice } from '../src/lib/voice.svelte';

describe('the voice', () => {
  afterEach(() => vi.unstubAllGlobals());

  async function page(search: string): Promise<string> {
    vi.resetModules();
    vi.stubGlobal('location', { search });
    const { render } = await import('svelte/server');
    const { default: App } = await import('../src/App.svelte');
    return render(App).body;
  }

  it('is only wanted when the address asks for it', () => {
    expect(['?voice', '?voice=1', '?a=b&voice'].map(wantsVoice)).toEqual([true, true, true]);
    expect(['', '?', '?voices', '?a=voice'].map(wantsVoice)).toEqual([false, false, false, false]);
  });

  it('leaves no trace on the page otherwise', async () => {
    expect(await page('')).not.toMatch(/kiosk/i);
    const body = await page('?voice');
    expect(body).toContain('id="kiosk"');
    expect(body).toContain('href="#kiosk"');
  });

  it('reads an answer only when it is in English', () => {
    expect(isEnglish('A public library belongs to the people of the city. The city pays for it and keeps it open for everyone.')).toBe(true);
    expect(isEnglish('**Yes.** It is open on Sundays, from 10 to 5.')).toBe(true);
    for (const { answer } of recordedAnswers()) expect(isEnglish(answer)).toBe(false);
    expect(isEnglish('De bibliotheek is van de stad en is op zondag open voor iedereen in de buurt.')).toBe(false);
    expect(isEnglish('')).toBe(false);
  });
});

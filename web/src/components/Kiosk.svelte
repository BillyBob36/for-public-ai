<script lang="ts">
  import { content, type KioskContent } from '../content';
  import { isEnglish, latest } from '../lib/voice.svelte';

  interface Voice {
    speak: (text: string, lang: string) => void;
  }

  interface Script {
    mount: (target: HTMLElement, options?: { text: string; lang: string }) => Voice;
  }

  let { kiosk }: { kiosk: KioskContent } = $props();

  let place: HTMLElement;
  let voice = $state.raw<Voice | null>(null);
  let step = $state<'waiting' | 'loading' | 'failed'>('waiting');
  /** What the voice was given last. Empty when it reads its own welcome. */
  let given = $state('');

  /** Another language would only get a refusal, so the voice then keeps its welcome. */
  const answer = $derived(isEnglish(latest.answer) ? latest.answer : '');
  const offered = $derived(!voice || (answer !== '' && answer !== given));

  /** Nothing is fetched before the first press. */
  async function read(): Promise<void> {
    if (step === 'loading') return;
    const text = answer;
    if (voice) {
      voice.speak(text, 'en');
      place.querySelector('button')?.focus({ preventScroll: true });
    } else {
      step = 'loading';
      try {
        const { mount } = (await import(/* @vite-ignore */ kiosk.src)) as Script;
        voice = mount(place, text ? { text, lang: 'en' } : undefined);
        step = 'waiting';
      } catch {
        step = 'failed';
        return;
      }
    }
    given = text;
  }
</script>

<section id="kiosk" aria-labelledby="kiosk-title">
  <h2 id="kiosk-title">{kiosk.title}</h2>
  <div class="desk">
    <p>{kiosk.text}</p>
    {#if offered}
      <button class="button" type="button" aria-busy={step === 'loading'} onclick={read}>{kiosk.button}</button>
    {/if}
    <div role="status">
      {#if step === 'failed'}<p>{content.chat.offline}</p>{/if}
    </div>
    <div class="card" data-ui bind:this={place}></div>
  </div>
</section>

<style>
  section {
    display: grid;
    gap: 24px;
    margin: var(--between) var(--edge) 0;
    padding: calc(var(--pad) + 8px) var(--pad);
    border-radius: var(--r-l);
    background: var(--pale);
  }

  .desk {
    min-width: 0;
  }

  .desk > p {
    max-width: 30em;
    font-size: var(--t-lead);
    line-height: 1.35;
  }

  .button,
  [role='status'] p,
  .card {
    margin-top: 24px;
  }

  .card {
    max-width: 688px;
    padding: 24px;
    border-radius: var(--r);
    background: var(--ground);
  }

  /* The voice puts itself in here, and moves the focus to its own button at once. */
  .card:empty {
    display: none;
  }

  @media (min-width: 1080px) {
    section {
      grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
      column-gap: clamp(48px, 6vw, 104px);
    }

    .desk {
      padding-top: 6px;
    }
  }
</style>

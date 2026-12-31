<script lang="ts">
  import { onMount } from 'svelte';
  import type { Exhibit } from '../../content';
  import { prefersLessMotion } from '../../lib/media';

  let { exhibit }: { exhibit: Extract<Exhibit, { kind: 'waits' }> } = $props();

  const before = $derived(exhibit.before);
  const after = $derived(exhibit.after);

  /** Both waits play side by side at their real length. The whole piece stands still at the end of the longer one. */
  let clock = $state(Number.POSITIVE_INFINITY);
  let piece: HTMLElement;
  let timer: ReturnType<typeof setInterval> | undefined;

  const over = $derived(clock >= before.first);
  const share = (first: number): number => Math.min(clock, first) / before.first;

  /** The words read so far, then the rest. The rest keeps its room, so nothing moves while the draft runs. */
  const draft = $derived.by((): readonly [string, string] => {
    if (over) return [before.draft, ''];
    const cut = before.draft.indexOf(' ', Math.floor(before.draft.length * share(before.first)));
    return cut < 0 ? [before.draft, ''] : [before.draft.slice(0, cut), before.draft.slice(cut)];
  });

  function play(): void {
    clearInterval(timer);
    const started = performance.now();
    clock = 0;
    timer = setInterval(() => {
      clock = (performance.now() - started) / 1000;
      if (over) clearInterval(timer);
    }, 50);
  }

  onMount(() => {
    const watcher = new IntersectionObserver(
      (entries) => {
        if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
        watcher.disconnect();
        play();
      },
      { threshold: 0.7 },
    );
    if (!prefersLessMotion()) watcher.observe(piece);
    return () => {
      watcher.disconnect();
      clearInterval(timer);
    };
  });
</script>

<div class="piece" bind:this={piece} data-ui>
  <p class="question" lang={exhibit.lang}>{exhibit.question}</p>

  <div class="run">
    <p class="head"><b>{before.title}</b> {before.says}</p>
    <span class="track"><span class="bar" style:transform="scaleX({share(before.first)})"></span></span>
    <p class="draft" lang={before.draftLang}>{draft[0]}<span class="rest">{draft[1]}</span></p>
  </div>

  <div class="run">
    <p class="head"><b>{after.title}</b> {after.says}</p>
    <span class="track"><span class="bar good" style:transform="scaleX({share(after.first)})"></span></span>
    <p class={{ rest: clock < after.first }} lang={exhibit.lang}>{after.answer}</p>
  </div>

  <p class="note">{exhibit.note}</p>
  <button class="button quiet" type="button" onclick={play} disabled={!over}>{exhibit.again}</button>
</div>

<style>
  .piece {
    display: grid;
    gap: 26px;
    padding: 22px var(--pad) 24px;
    border-radius: var(--r-l);
    background: var(--pale);
    line-height: 1.45;
  }

  .question {
    font-size: var(--t-lead);
    font-weight: 650;
    line-height: 1.25;
    letter-spacing: -0.01em;
  }

  .run {
    display: grid;
    gap: 10px;
  }

  .head b {
    margin-right: 0.35em;
  }

  /* The whole width is the longer wait, for both. */
  .track {
    height: 14px;
    border-radius: 3px;
    background: var(--ground);
    overflow: hidden;
  }

  .bar {
    display: block;
    height: 100%;
    background: var(--ink);
    transform-origin: left;
  }

  .bar.good {
    background: var(--sign);
  }

  .draft {
    font-style: italic;
  }

  .rest {
    opacity: 0;
  }

  .note {
    color: var(--muted);
    font-size: var(--t-small);
    line-height: 1.4;
  }

  .button {
    justify-self: start;
    background: var(--ground);
  }

  .button:disabled {
    color: var(--muted);
    cursor: default;
  }
</style>

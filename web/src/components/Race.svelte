<script lang="ts">
  import { onMount } from 'svelte';
  import { content } from '../content';
  import { openRaceWhenFree } from '../lib/api';
  import { prefersLessMotion } from '../lib/media';
  import { applyRaceEvent, emptyRace, hasStarted, stopsAfterTest } from '../lib/race';
  import { server } from '../lib/server.svelte';
  import type { RaceMode } from '../lib/types';
  import Lane from './Lane.svelte';

  const words = content.race;
  /** Long enough to read a result before the next test wipes it. */
  const PAUSE = 1600;

  let race = $state.raw(emptyRace('403'));
  /** Results stay on the buttons, so the four tests can be compared. */
  let scores = $state<Partial<Record<RaceMode, string>>>({});
  /** Pressed during a test: it starts when that one is over. */
  let next = $state<RaceMode | null>(null);

  let road: HTMLElement;
  let close = (): void => {};
  let pause: ReturnType<typeof setTimeout> | undefined;

  const underway = $derived(race.status === 'running' || race.status === 'waiting');
  const stuck = $derived(race.status === 'busy' || race.status === 'failed');

  const verdict = $derived.by((): string => {
    const { now, fixed } = race.lanes;
    if (now.totals && fixed.totals) return words.verdict(now.totals, fixed.totals, stopsAfterTest(fixed));
    switch (race.status) {
      case 'running':
        return words.running;
      case 'waiting':
        return words.waiting;
      case 'busy':
        return race.message || words.busy;
      case 'failed':
        return hasStarted(race) ? words.stopped : words.failed;
      default:
        return words.idle;
    }
  });

  onMount(() => {
    const watcher = new IntersectionObserver(
      (entries) => {
        if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
        watcher.disconnect();
        if (race.status === 'idle') run(race.mode);
      },
      { threshold: 0.4 },
    );
    if (!prefersLessMotion()) watcher.observe(road);
    return () => {
      watcher.disconnect();
      clearTimeout(pause);
      close();
    };
  });

  function run(mode: RaceMode): void {
    clearTimeout(pause);
    close();
    next = null;
    race = emptyRace(mode, 'running');
    close = openRaceWhenFree(mode, (event) => {
      race = applyRaceEvent(race, event);
      if (underway) return;
      if (race.status === 'done') {
        const { now, fixed } = race.lanes;
        scores[mode] = words.score.result(now.brokenCalls, fixed.brokenCalls);
      }
      if (next) pause = setTimeout(run, PAUSE, next);
    });
  }

  function choose(mode: RaceMode): void {
    if (!underway) run(mode);
    else next = mode === race.mode || mode === next ? null : mode;
  }

  function score(mode: RaceMode): string {
    if (mode === next) return words.score.next;
    if (mode !== race.mode || !underway) return scores[mode] ?? words.score.idle;
    return race.status === 'running' ? words.score.running : words.score.next;
  }
</script>

<section id="race" aria-labelledby="race-title">
  <div class="head">
    <h2 id="race-title">{words.title}</h2>
    <p>{words.question}</p>
  </div>

  <div class="modes" role="group" aria-label={words.pick}>
    {#each words.modes as { id, label } (id)}
      <button type="button" aria-pressed={race.mode === id && race.status !== 'idle'} onclick={() => choose(id)}>
        <b>{label}</b>
        <span>{score(id)}</span>
      </button>
    {/each}
  </div>

  <div class="road" bind:this={road} data-ui>
    <ul>
      <li><span class="mark cross"></span>{words.legend.broken}</li>
      <li><span class="mark disc"></span>{words.legend.healthy}</li>
    </ul>
    <Lane name={words.lanes.now} lane={race.lanes.now} />
    <svg class="line" aria-hidden="true"><line x1="0" x2="100%" y1="50%" y2="50%" /></svg>
    <Lane name={words.lanes.fixed} lane={race.lanes.fixed} tested />
  </div>

  <div class="foot">
    <div class="result">
      <p class="verdict" aria-live="polite">{verdict}</p>
      {#if stuck}<button class="button" type="button" onclick={() => run(race.mode)}>{words.again}</button>{/if}
    </div>
    <div class="notes">
      <p>{words.note(server.config?.race.litellm ?? null)}</p>
      <p>{words.pace}</p>
    </div>
  </div>
</section>

<style>
  section {
    margin-top: var(--between);
  }

  .head,
  .foot {
    padding-inline: var(--gutter);
  }

  .head p {
    margin-top: 0.3em;
    font-size: var(--t-large);
    line-height: 1.12;
    letter-spacing: -0.015em;
    text-wrap: balance;
  }

  .modes {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 4px;
    margin: 28px var(--edge) 4px;
  }

  .modes button {
    display: grid;
    align-content: center;
    gap: 3px;
    min-height: 72px;
    padding: 12px 14px;
    border: 0;
    border-radius: var(--r);
    background: var(--pale);
    font-size: 1rem;
    line-height: 1.25;
    text-align: left;
    transition: background-color 180ms ease;
  }

  .modes b {
    font-weight: 650;
  }

  .modes span {
    font-variant-numeric: tabular-nums;
  }

  .modes [aria-pressed='true'] {
    background: var(--ink);
    color: var(--ground);
  }

  @media (hover: hover) {
    .modes button:hover {
      background: var(--pale-deep);
    }

    .modes [aria-pressed='true']:hover {
      background: var(--ink-lifted);
    }
  }

  .road {
    margin-inline: var(--edge);
    padding: 20px var(--pad) 10px;
    border-radius: var(--r-l);
    background: var(--pale-deep);
  }

  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 32px;
    margin-bottom: 26px;
    font-size: 1rem;
    line-height: 1.3;
  }

  li {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .mark {
    flex: none;
    width: 16px;
    height: 16px;
    forced-color-adjust: none;
  }

  .disc {
    border-radius: 50%;
    background: var(--sign);
  }

  .cross {
    background: var(--ink);
    clip-path: polygon(
      19% 0,
      50% 31%,
      81% 0,
      100% 19%,
      69% 50%,
      100% 81%,
      81% 100%,
      50% 69%,
      19% 100%,
      0 81%,
      31% 50%,
      0 19%
    );
  }

  /* The broken white line between two lanes, from one side of the road to the other. */
  .line {
    width: calc(100% + 2 * var(--pad));
    height: 6px;
    margin: 10px calc(-1 * var(--pad)) 24px;
    stroke: var(--ground);
    stroke-dasharray: 34 22;
    stroke-width: 6px;
  }

  .foot {
    display: grid;
    gap: 14px;
    margin-top: 24px;
  }

  /* Room for the longest verdict, so the page does not move when it arrives. */
  .result {
    display: grid;
    align-content: start;
    justify-items: start;
    gap: 14px;
    min-height: calc(3.75 * var(--t-lead));
  }

  .verdict {
    max-width: 36em;
    font-size: var(--t-lead);
    font-weight: 650;
    line-height: 1.25;
    letter-spacing: -0.01em;
  }

  .notes {
    display: grid;
    align-content: start;
    gap: 8px;
    max-width: 44em;
    font-size: 1rem;
    line-height: 1.45;
  }

  @media (min-width: 700px) {
    .modes {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px;
      margin-block: 32px 8px;
    }

    .modes button {
      min-height: 84px;
      padding: 14px clamp(14px, 1.5vw, 22px);
    }

    .road {
      padding-block: 26px 36px;
    }

    .line {
      height: 8px;
      margin-block: 30px;
      stroke-dasharray: 52 34;
      stroke-width: 8px;
    }

    .result {
      min-height: calc(2.5 * var(--t-lead));
    }
  }

  @media (min-width: 1080px) {
    .modes button {
      font-size: var(--t-body);
    }

    .foot {
      grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
      column-gap: 64px;
    }
  }
</style>

<script lang="ts">
  import { content } from '../content';
  import { seconds, wait } from '../lib/format';
  import { countLane, type LaneState } from '../lib/race';
  import Arrow from './Arrow.svelte';

  /** `tested`: this lane gets a test on the way, so there is room under it for the word. */
  let { name, lane, tested = false }: { name: string; lane: LaneState; tested?: boolean } = $props();

  const words = content.race;
  const count = $derived(countLane(lane));

  /** Where question `i` stands: column and row, with four rows on a phone and two on a wide screen. */
  const place = (i: number): string =>
    [4, 2].map((rows) => `--col-${rows}: ${Math.ceil(i / rows)}; --row-${rows}: ${((i - 1) % rows) + 1}`).join('; ');
</script>

<div class={['lane', { tested }]}>
  <p class="name road-sign small">{name}<Arrow /></p>
  <p class="stats">
    {#if lane.totals}
      {words.stats(wait(lane.totals.medianMs), seconds(lane.totals.totalS), lane.dots.length)}
      {#if lane.totals.noAnswer > 0}
        <span class="missed"><span class="mark broken lost" aria-hidden="true"></span> {words.noAnswer(lane.totals.noAnswer)}</span>
      {/if}
    {/if}
  </p>
  <div class="marks" role="img" aria-label={words.summary(name, count, lane.check)}>
    {#each lane.dots as dot, index (index)}
      <span class={['mark', dot?.first, { lost: dot?.answered === false }]} title={dot?.answered === false ? words.missed : undefined}
      ></span>
    {/each}
    {#if lane.check}<span class="check" style={place(lane.check)}><b>{words.check}</b></span>{/if}
  </div>
  <p class="count"><b>{lane.brokenCalls}</b>{words.wasted(lane.brokenCalls)}</p>
</div>

<style>
  .lane {
    display: grid;
    grid-template-areas:
      'name count'
      'marks marks'
      'stats stats';
    grid-template-columns: auto minmax(0, 1fr);
    align-items: end;
    row-gap: 16px;
  }

  .name {
    grid-area: name;
    display: flex;
    align-items: center;
    gap: 0.5em;
    width: fit-content;
    padding: 11px 14px;
    font-weight: 650;
    line-height: 1.2;
  }

  /* Two lines on a phone: the second one is for questions that got no answer. */
  .stats {
    grid-area: stats;
    min-height: 2.8em;
    font-size: 1rem;
    line-height: 1.4;
  }

  /* One mark is one question. They fill column by column, so the same question sits at the same place in both lanes. */
  .marks {
    --gap: 7px;
    --rows: 4;
    grid-area: marks;
    position: relative;
    display: grid;
    grid-template-rows: repeat(4, auto);
    grid-template-columns: repeat(10, minmax(0, 1fr));
    grid-auto-flow: column;
    gap: var(--gap);
    forced-color-adjust: none;
  }

  .tested .marks {
    margin-bottom: 14px;
  }

  .mark {
    aspect-ratio: 1;
    border-radius: 50%;
    background: var(--ground);
  }

  .mark::before {
    content: '';
    display: block;
    height: 100%;
  }

  .mark.broken,
  .mark.healthy {
    background: none;
  }

  .mark.broken::before,
  .mark.healthy::before {
    animation: arrive 160ms var(--ease-out);
  }

  .mark.healthy::before {
    border-radius: 50%;
    background: var(--sign);
  }

  /* The cross that closes a lane. */
  .mark.broken::before {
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

  /* No answer at all: the same cross, on a full mark. */
  .mark.lost {
    background: var(--ink);
  }

  .mark.lost::before {
    background: var(--ground);
    scale: 0.56;
  }

  .missed {
    display: block;
    white-space: nowrap;
  }

  .missed .mark {
    display: inline-block;
    width: 16px;
    vertical-align: -2px;
    forced-color-adjust: none;
  }

  /*
    The test: a thin line between two questions, drawn over the gaps, so no mark moves.
    It goes down one side of the tested question, passes under it, and leaves by the other side.
  */
  .check {
    --col: var(--col-4);
    --row: var(--row-4);
    --level: calc(100% * var(--row) / var(--rows));
    position: absolute;
    inset: calc(var(--gap) / -2);
    grid-row: 1 / -1;
    grid-column: var(--col) / span 1;
    animation: appear 240ms var(--ease-out);
  }

  .check::before,
  .check::after {
    content: '';
    position: absolute;
    border: 0 solid var(--ink);
  }

  .check::before {
    inset: -1px -1px auto;
    height: calc(var(--level) + 2px);
    border-width: 0 2px 2px 0;
  }

  .check::after {
    top: calc(var(--level) - 1px);
    bottom: -20px;
    left: -1px;
    border-left-width: 2px;
  }

  .check b {
    position: absolute;
    top: calc(100% + 2px);
    left: 7px;
    font-size: 1rem;
    font-weight: 600;
    line-height: 1.2;
  }

  @keyframes appear {
    from {
      opacity: 0;
    }
  }

  @keyframes arrive {
    from {
      opacity: 0;
      transform: translateX(-14px);
    }
  }

  .count {
    grid-area: count;
    font-size: 1rem;
    font-weight: 600;
    line-height: 1.2;
    text-align: right;
  }

  .count b {
    display: block;
    margin-bottom: 0.1em;
    font-size: var(--t-figure);
    font-variant-numeric: tabular-nums;
    font-weight: 750;
    line-height: 0.76;
    letter-spacing: -0.045em;
  }

  @media (min-width: 700px) {
    .lane {
      grid-template-areas:
        'name stats count'
        'marks marks count';
      grid-template-columns: auto minmax(0, 1fr) minmax(150px, 17.5%);
    }

    .name {
      font-size: 1.1875rem;
    }

    .stats {
      align-self: center;
      min-height: 1.4em;
      text-align: right;
    }

    .missed {
      display: inline;
      margin-left: 4px;
    }

    .marks {
      --gap: clamp(5px, 0.9vw, 14px);
      --rows: 2;
      grid-template-rows: repeat(2, auto);
      grid-template-columns: repeat(20, minmax(0, 1fr));
    }

    /* Here the word stands in the margin of the road. */
    .tested .marks {
      margin-bottom: 0;
    }

    .check {
      --col: var(--col-2);
      --row: var(--row-2);
    }

    .count {
      font-size: var(--t-body);
    }
  }
</style>

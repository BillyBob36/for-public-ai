<script lang="ts">
  import { content } from '../content';
  import Arrow from './Arrow.svelte';

  const words = content.three;
</script>

<section id="fixes" aria-labelledby="fixes-title">
  <div class="head">
    <h2 id="fixes-title">{words.title}</h2>
    <p>{words.intro}</p>
  </div>

  <ol>
    {#each words.cards as { problem, change, before, after, text, demo, patch } (patch)}
      <li>
        <h3>{problem}</h3>
        <p>{change}</p>
        <div class="proof">
          <p class="figure">
            <span class="before">{before}</span>
            <span class="sr-only">{words.to}</span>
            <span class="to" aria-hidden="true"><Arrow /></span>
            <b>{after}</b>
          </p>
          <p class="text">{text}</p>
        </div>
        <div class="ways">
          <a class="button" href={demo}>{words.demo}<span class="sr-only">: {problem}</span></a>
          <a class="read" href={patch}>{words.read}<span class="sr-only">: {problem}</span></a>
        </div>
      </li>
    {/each}
  </ol>
</section>

<style>
  section {
    margin-top: var(--between);
  }

  .head {
    padding-inline: var(--gutter);
  }

  .head p {
    max-width: 36em;
    margin-top: 0.7em;
    font-size: var(--t-lead);
    line-height: 1.35;
  }

  ol {
    display: grid;
    gap: 12px;
    margin-top: 40px;
    padding-inline: var(--edge);
  }

  li {
    display: grid;
    align-content: start;
    gap: 14px;
    padding: calc(var(--pad) + 4px) var(--pad) var(--pad);
    border-radius: var(--r-l);
    background: var(--pale);
  }

  h3 {
    font-size: var(--t-lead);
    line-height: 1.18;
    letter-spacing: -0.015em;
    text-wrap: pretty;
  }

  /* The figures grow with the card, not with the window. */
  .proof {
    align-self: end;
    margin-top: 18px;
    container-type: inline-size;
  }

  .figure {
    display: flex;
    align-items: baseline;
    gap: 0.28em;
    font-size: clamp(2.5rem, 17cqi, 4.5rem);
    font-variant-numeric: tabular-nums;
    font-weight: 750;
    letter-spacing: -0.045em;
    line-height: 1;
    white-space: nowrap;
  }

  .before {
    color: var(--muted);
    font-size: 0.6em;
    font-weight: 600;
  }

  .to {
    align-self: center;
    font-size: 0.4em;
    transform: rotate(-90deg);
  }

  b {
    font-weight: inherit;
  }

  .text {
    margin-top: 10px;
    color: var(--muted);
    line-height: 1.4;
  }

  .ways {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 20px;
    margin-top: 8px;
  }

  .read {
    display: inline-flex;
    align-items: center;
    min-height: 48px;
    font-weight: 600;
  }

  @media (min-width: 1080px) {
    ol {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      row-gap: 0;
      margin-top: 56px;
    }

    /* The three cards share their rows, so the figures stand on one line. */
    li {
      grid-row: span 4;
      grid-template-rows: subgrid;
      row-gap: 14px;
    }
  }
</style>

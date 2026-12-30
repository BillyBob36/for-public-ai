<script lang="ts">
  import { content } from '../content';

  const words = content.plan;
</script>

<section id="plan" class="road-sign" aria-labelledby="plan-title">
  <h2 id="plan-title">{words.title}</h2>
  <ol>
    {#each words.rows as { goal, detail, days } (days)}
      <li>
        <p class="days">{words.days(days)}</p>
        <h3>{goal}</h3>
        <p class="detail">{detail}</p>
      </li>
    {/each}
  </ol>
</section>

<style>
  /* A distance sign: where the road goes, and how far it is. */
  section {
    margin: var(--between) var(--edge) 0;
    padding: calc(var(--pad) + 12px) var(--pad);
  }

  ol {
    display: grid;
    gap: 36px;
    margin-top: 36px;
  }

  h3 {
    margin-top: 6px;
    font-size: var(--t-large);
    line-height: 1.1;
    letter-spacing: -0.02em;
    text-wrap: pretty;
  }

  .detail {
    max-width: 40em;
    margin-top: 10px;
  }

  .days {
    font-size: var(--t-lead);
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    line-height: 1.2;
  }

  @media (min-width: 700px) {
    section {
      padding-block: calc(var(--pad) + 20px);
    }

    ol {
      gap: 48px;
      margin-top: clamp(48px, 5vw, 80px);
    }

    li {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      column-gap: 48px;
      align-items: baseline;
    }

    h3 {
      grid-area: 1 / 1;
      max-width: 22em;
      margin-top: 0;
    }

    .detail {
      grid-area: 2 / 1;
    }

    .days {
      grid-area: 1 / 2;
      font-size: var(--t-title);
      line-height: 1;
      letter-spacing: -0.03em;
    }
  }
</style>

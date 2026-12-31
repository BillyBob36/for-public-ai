<script lang="ts">
  import { content } from '../content';

  const words = content.posting;
</script>

<section id="posting" aria-labelledby="posting-title">
  <h2 id="posting-title">{words.title}</h2>
  {#each words.parts as { title, rows } (title)}
    <div class="part">
      <h3>{title}</h3>
      <dl>
        {#each rows as [asked, answer] (asked)}
          <div>
            <dt>{asked}</dt>
            <dd>{answer}</dd>
          </div>
        {/each}
      </dl>
    </div>
  {/each}
</section>

<style>
  section {
    margin-top: var(--between);
    padding-inline: var(--gutter);
  }

  .part {
    margin-top: 48px;
  }

  h3 {
    font-size: var(--t-large);
    line-height: 1.1;
    letter-spacing: -0.02em;
  }

  dl {
    display: grid;
    gap: 28px;
    margin-top: 24px;
  }

  dt {
    font-weight: 700;
    line-height: 1.35;
  }

  dd {
    max-width: 40em;
    margin-top: 4px;
    overflow-wrap: anywhere;
  }

  @media (min-width: 1080px) {
    dl > div {
      display: grid;
      grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
      column-gap: clamp(48px, 6vw, 104px);
    }

    dd {
      margin-top: 0;
    }
  }
</style>

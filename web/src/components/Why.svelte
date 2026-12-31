<script lang="ts">
  import { content } from '../content';

  const words = content.why;
  /** The portrait stays out of the public repository, so the page has to stand without it. */
  const portrait = Object.values(
    import.meta.glob<string>('../assets/portrait.webp', { eager: true, query: '?url', import: 'default' }),
  )[0];
</script>

<section id="why" aria-labelledby="why-title">
  <div class="words">
    <h2 id="why-title">{words.title}</h2>
    {#each words.text as paragraph (paragraph)}
      <p>{paragraph}</p>
    {/each}
  </div>

  {#if portrait}
    <figure>
      <img src={portrait} alt={words.portrait.alt} width="1120" height="840" loading="lazy" />
      <figcaption>{words.portrait.caption}</figcaption>
    </figure>
  {/if}

  <dl>
    {#each words.facts as { name, href, text } (name)}
      <div>
        <dt>{#if href}<a {href}>{name}</a>{:else}{name}{/if}</dt>
        <dd>{text}</dd>
      </div>
    {/each}
  </dl>

  <div class="months">
    <h3>{words.months.title}</h3>
    <ol>
      {#each content.plan.rows as { goal, days } (days)}
        <li><b>{content.plan.days(days)}</b> {goal}</li>
      {/each}
    </ol>
    <a class="more" href="#plan">{words.months.more}</a>
  </div>

  <a class="button" href="mailto:{content.contact.email}">{words.contact}</a>
</section>

<style>
  section {
    display: grid;
    gap: 40px;
    margin-top: var(--between);
    padding-inline: var(--gutter);
  }

  .words p {
    max-width: 36em;
    margin-top: 1em;
    font-size: var(--t-lead);
    line-height: 1.4;
  }

  figure {
    min-width: 0;
  }

  img {
    display: block;
    width: 100%;
    height: auto;
    border-radius: var(--r-l);
    background: var(--pale);
  }

  figcaption {
    margin-top: 10px;
    color: var(--muted);
    font-size: var(--t-small);
    line-height: 1.4;
  }

  dl,
  ol {
    display: grid;
    gap: 24px;
  }

  dt {
    font-size: var(--t-lead);
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.015em;
  }

  dt a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    margin-block: -10px;
  }

  dd {
    max-width: 32em;
    margin-top: 6px;
  }

  h3 {
    font-size: var(--t-large);
    line-height: 1.1;
    letter-spacing: -0.02em;
  }

  ol {
    margin-top: 20px;
  }

  li b {
    display: block;
    font-variant-numeric: tabular-nums;
  }

  .more {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    margin-top: 12px;
    font-weight: 600;
  }

  .button {
    justify-self: start;
  }

  @media (min-width: 700px) {
    dl,
    ol {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      column-gap: clamp(24px, 4vw, 72px);
    }
  }

  @media (min-width: 1080px) {
    section {
      grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
      gap: 72px clamp(48px, 6vw, 104px);
    }

    dl,
    .months {
      grid-column: 1 / -1;
    }

    figure {
      align-self: center;
    }
  }
</style>

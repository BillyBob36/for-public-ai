<script lang="ts">
  import { content } from '../content';

  const words = content.agents;

  /** The first sentence carries the line. The second one explains it. */
  function split(line: string): readonly [string, string] {
    const end = line.indexOf('. ');
    return end < 0 ? [line, ''] : [line.slice(0, end + 1), line.slice(end + 1)];
  }
</script>

<section id="agents" aria-labelledby="agents-title">
  <h2 id="agents-title">{words.title[0]}<br />{words.title[1]}</h2>
  <div>
    <ul>
      {#each words.lines as line (line)}
        {const parts = $derived(split(line))}
        <li><b>{parts[0]}</b>{parts[1]}</li>
      {/each}
    </ul>
    <a href={words.rules.href}>{words.rules.text}</a>
  </div>
</section>

<style>
  section {
    display: grid;
    gap: 36px;
    margin-top: var(--between);
    padding-inline: var(--gutter);
  }

  ul {
    display: grid;
    gap: 22px;
  }

  li {
    max-width: 30em;
    font-size: var(--t-lead);
    line-height: 1.32;
    letter-spacing: -0.005em;
  }

  b {
    font-weight: 700;
  }

  a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    margin-top: 18px;
    font-weight: 600;
  }

  @media (min-width: 1080px) {
    section {
      grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
      column-gap: clamp(48px, 6vw, 104px);
    }

    ul {
      gap: 30px;
      padding-top: 6px;
    }

    a {
      margin-top: 26px;
    }
  }
</style>

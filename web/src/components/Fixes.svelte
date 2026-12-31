<script lang="ts">
  import { content, type Fix } from '../content';
  import CodePiece from './exhibits/CodePiece.svelte';
  import FigurePiece from './exhibits/FigurePiece.svelte';
  import RulePiece from './exhibits/RulePiece.svelte';
  import ShotsPiece from './exhibits/ShotsPiece.svelte';
  import SignPiece from './exhibits/SignPiece.svelte';
  import WaitsPiece from './exhibits/WaitsPiece.svelte';

  const words = content.fixes;
  const rows: readonly Fix[] = words.rows;
</script>

<section id="repairs" aria-labelledby="repairs-title">
  <div class="head">
    <h2 id="repairs-title">{words.title}</h2>
    <p>{words.intro} <a href={words.all.href}>{words.all.label}</a></p>
  </div>

  <ul>
    {#each rows as { id, problem, change, patch, also, exhibit } (patch)}
      <li id="fix-{id}">
        <div class="fix">
          <h3>{problem}</h3>
          <p>{change}</p>
          <a href={patch}>{words.read}<span class="sr-only">: {problem}</span></a>
          {#if also}
            <p>{also.text}</p>
            <a href={also.link.href}>{also.link.label}</a>
          {/if}
        </div>
        <div class="exhibit">
          {#if exhibit.kind === 'sign'}
            <SignPiece {exhibit} />
          {:else if exhibit.kind === 'figure'}
            <FigurePiece {exhibit} />
          {:else if exhibit.kind === 'waits'}
            <WaitsPiece {exhibit} />
          {:else if exhibit.kind === 'code'}
            <CodePiece {exhibit} />
          {:else if exhibit.kind === 'shots'}
            <ShotsPiece {exhibit} />
          {:else}
            <RulePiece {exhibit} />
          {/if}
        </div>
      </li>
    {/each}
  </ul>
</section>

<style>
  section {
    margin-top: var(--between);
    padding-inline: var(--gutter);
  }

  .head p {
    max-width: 36em;
    margin-top: 0.7em;
    font-size: var(--t-lead);
    line-height: 1.35;
  }

  ul {
    display: grid;
    gap: 72px;
    margin-top: 56px;
  }

  li {
    display: grid;
    gap: 24px;
  }

  .fix {
    display: grid;
    align-content: start;
    justify-items: start;
    gap: 10px;
  }

  h3 {
    font-size: var(--t-lead);
    line-height: 1.18;
    letter-spacing: -0.015em;
    text-wrap: pretty;
  }

  .fix p {
    max-width: 30em;
  }

  a {
    font-weight: 600;
  }

  .fix a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }

  .exhibit {
    min-width: 0;
  }

  @media (min-width: 1080px) {
    ul {
      gap: 96px;
      margin-top: 80px;
    }

    li {
      grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
      column-gap: clamp(48px, 6vw, 104px);
    }

    .fix {
      gap: 14px;
    }
  }
</style>

<script lang="ts">
  import { content } from '../content';
  import Chat from './Chat.svelte';
  import Ways from './Ways.svelte';

  const words = content.hero;
</script>

<header>
  <div class="intro">
    <p class="exit road-sign small">{words.notice}</p>
    <div class="board road-sign">
      <h1>{words.title[0]}<br />{words.title[1]}</h1>
      <p class="text">{words.text}</p>
      <div class="ways wide"><Ways /></div>
    </div>
  </div>
  <Chat />
  <div class="ways narrow road-sign"><Ways /></div>
</header>

<style>
  header {
    display: grid;
    gap: var(--edge);
    padding: var(--edge);
  }

  .intro {
    container-type: inline-size;
    display: grid;
    grid-template-rows: auto 1fr;
    gap: 4px;
    min-width: 0;
  }

  /* The small plate that sits on top of a big sign and carries the exit number. */
  .exit {
    width: fit-content;
    max-width: 100%;
    padding: 11px 16px;
    font-size: var(--t-small);
    font-weight: 500;
    line-height: 1.35;
  }

  .board {
    display: flex;
    flex-direction: column;
    padding: 28px var(--pad) 28px;
  }

  h1 {
    font-size: var(--t-display);
    line-height: 0.98;
    letter-spacing: -0.03em;
    margin-left: -0.04em;
  }

  .text {
    max-width: 34em;
    margin-top: 18px;
    font-size: var(--t-body);
    line-height: 1.45;
  }

  .ways.wide {
    display: none;
  }

  .ways.narrow {
    padding: 28px var(--pad);
  }

  @media (min-width: 700px) {
    header {
      gap: 12px;
    }

    .board {
      display: grid;
      grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
      column-gap: 40px;
      align-items: end;
      padding-block: calc(var(--pad) + 8px);
    }

    h1,
    .text {
      grid-column: 1;
    }

    .ways.wide {
      display: block;
      grid-column: 2;
      grid-row: 1 / span 2;
    }

    .ways.narrow {
      display: none;
    }
  }

  @media (min-width: 1080px) {
    header {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.06fr);
      height: clamp(660px, 100svh, 940px);
    }

    .board {
      display: flex;
      align-items: stretch;
      padding: calc(var(--pad) + 6px) var(--pad);
    }

    /* As wide as the sign allows. */
    h1 {
      font-size: 12.7cqi;
    }

    .text {
      max-width: 27em;
      margin-top: clamp(20px, 3.2svh, 32px);
      font-size: clamp(1.125rem, 0.85rem + 0.6vw, 1.5rem);
      line-height: 1.4;
    }

    .ways.wide {
      margin-top: auto;
    }
  }
</style>

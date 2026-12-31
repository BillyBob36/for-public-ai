<script lang="ts">
  import { content } from '../content';
  import { everything } from '../lib/everything.svelte';
  import Agents from './Agents.svelte';
  import Fixes from './Fixes.svelte';
  import Plan from './Plan.svelte';
  import Posting from './Posting.svelte';
  import Race from './Race.svelte';
  import Replay from './Replay.svelte';

  const words = content.everything;
</script>

<section id="everything" aria-labelledby="everything-title">
  <div class="frame">
    <h2 id="everything-title">{words.title}</h2>
    <p>{words.text}</p>
    <button
      class="button"
      type="button"
      aria-expanded={everything.open}
      aria-controls={everything.open ? 'rest' : undefined}
      onclick={() => (everything.open = !everything.open)}
    >
      {everything.open ? words.close : words.open}
    </button>
  </div>

  {#if everything.open}
    <div id="rest">
      <Race />
      <Fixes />
      {#if content.replay}<Replay replay={content.replay} />{/if}
      <Plan />
      <Posting />
      <Agents />
    </div>
  {/if}
</section>

<style>
  section {
    margin-top: var(--between);
  }

  .frame {
    display: grid;
    justify-items: start;
    gap: 20px;
    margin-inline: var(--edge);
    padding: calc(var(--pad) + 12px) var(--pad);
    border-radius: var(--r-l);
    background: var(--pale);
  }

  p {
    max-width: 36em;
    font-size: var(--t-lead);
    line-height: 1.35;
  }

  .button {
    margin-top: 8px;
  }
</style>

<script lang="ts">
  import Agents from './components/Agents.svelte';
  import Fixes from './components/Fixes.svelte';
  import Footer from './components/Footer.svelte';
  import Hero from './components/Hero.svelte';
  import Kiosk from './components/Kiosk.svelte';
  import Plan from './components/Plan.svelte';
  import Race from './components/Race.svelte';
  import Replay from './components/Replay.svelte';
  import { content } from './content';
  import { kiosk } from './lib/voice.svelte';
</script>

<a class="skip button" href="#chat">{content.skip}</a>
<Hero />
<main>
  <Race />
  <Fixes />
  {#if content.replay}<Replay replay={content.replay} />{/if}
  <Plan />
  <Agents />
  {#if kiosk}<Kiosk {kiosk} />{/if}
</main>
<Footer />

<style>
  /* Off the page until the keyboard reaches it. */
  .skip {
    position: fixed;
    top: 12px;
    left: 12px;
    z-index: 1;
  }

  .skip:not(:focus-visible) {
    clip-path: inset(50%);
  }
</style>

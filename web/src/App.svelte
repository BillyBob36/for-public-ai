<script lang="ts">
  import { onMount } from 'svelte';
  import Everything from './components/Everything.svelte';
  import Footer from './components/Footer.svelte';
  import Hero from './components/Hero.svelte';
  import Kiosk from './components/Kiosk.svelte';
  import Three from './components/Three.svelte';
  import Why from './components/Why.svelte';
  import { content } from './content';
  import { follow } from './lib/everything.svelte';
  import { kiosk } from './lib/voice.svelte';

  onMount(() => void follow(location.hash));

  /** Pressing the link of the place the address already names does not change the address. */
  function again(event: MouseEvent): void {
    const link = event.target instanceof Element ? event.target.closest('a') : null;
    if (link?.hash && link.hash === location.hash && link.pathname === location.pathname) void follow(link.hash);
  }
</script>

<svelte:window onhashchange={() => void follow(location.hash)} onclick={again} />

<a class="skip button" href="#chat">{content.skip}</a>
<Hero />
<main>
  <Three />
  <Why />
  <Everything />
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

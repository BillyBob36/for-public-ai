<script lang="ts">
  import { content } from '../content';
  import { kiosk } from '../lib/voice.svelte';
  import Arrow from './Arrow.svelte';

  const destinations = content.hero.destinations.filter(({ href }) => content.replay || href !== '#switch');
  if (kiosk) destinations.push({ label: kiosk.title, href: '#kiosk' });
</script>

<nav aria-label={content.hero.ways}>
  <ul>
    {#each destinations as { label, href } (href)}
      <li><a {href}><Arrow />{label}</a></li>
    {/each}
  </ul>
</nav>

<style>
  ul {
    display: grid;
    gap: 2px;
    /* The hit area is taller than the words. Pull it back so the words line up with the text above. */
    margin-block: -8px;
  }

  a {
    display: flex;
    align-items: center;
    gap: 0.6em;
    width: fit-content;
    min-height: 44px;
    padding-block: 4px;
    font-size: var(--t-lead);
    font-weight: 600;
    line-height: 1.15;
    letter-spacing: -0.01em;
    text-decoration-color: transparent;
    transition: text-decoration-color 180ms ease;
  }

  a :global(svg) {
    transition: transform 180ms var(--ease-out);
  }

  @media (hover: hover) {
    a:hover {
      text-decoration-color: currentColor;
    }

    a:hover :global(svg) {
      transform: translateY(4px);
    }
  }
</style>

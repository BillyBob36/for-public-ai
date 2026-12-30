<script lang="ts">
  import { plateFor } from '../lib/plates';

  /** The oval sticker with a country code, as seen on the back of cars. Always next to the full name. */
  let { country, rimmed = false }: { country: string; rimmed?: boolean } = $props();

  const plate = $derived(plateFor(country));
</script>

{#if plate}
  <svg class={{ rimmed }} viewBox="0 0 46 31" aria-hidden="true" focusable="false">
    <ellipse cx="23" cy="15.5" rx="22" ry="14.5" />
    <text x="23" y="21.2" text-anchor="middle">{plate}</text>
  </svg>
{/if}

<style>
  svg {
    display: inline-block;
    flex: none;
    width: 2em;
    height: 1.35em;
    vertical-align: -0.3em;
    forced-color-adjust: none;
  }

  ellipse {
    fill: var(--ground);
  }

  .rimmed ellipse {
    stroke: var(--ink);
    stroke-width: 1.8;
  }

  text {
    fill: var(--ink);
    font-size: 16.5px;
    font-weight: 700;
  }
</style>

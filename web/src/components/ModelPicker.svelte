<script lang="ts">
  import { content } from '../content';
  import type { Model } from '../lib/types';
  import Oval from './Oval.svelte';

  interface Props {
    models: readonly Model[];
    chosen: string;
    swissOnly: boolean;
  }

  let { models, chosen = $bindable(), swissOnly }: Props = $props();
</script>

<fieldset>
  <legend class="sr-only">{content.chat.picker}</legend>
  {#each models as model (model.id)}
    {const blocked = $derived(swissOnly && !model.swiss)}
    <label class={{ chosen: model.id === chosen, blocked }}>
      <input class="sr-only" type="radio" name="model" value={model.id} bind:group={chosen} />
      <span class="name">{model.name}</span>
      <span class="place">
        {#if blocked}
          {content.chat.noSwiss}
        {:else}
          <Oval country={model.country} rimmed={model.id !== chosen} />{model.countryName}
        {/if}
      </span>
    </label>
  {/each}
</fieldset>

<style>
  fieldset {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
    min-width: 0;
    padding: 0;
    border: 0;
  }

  label {
    position: relative;
    display: grid;
    gap: 5px;
    align-content: center;
    min-height: 64px;
    padding: 9px 13px 10px;
    border-radius: var(--r);
    background: var(--ground);
    cursor: pointer;
    transition: background-color 180ms ease;
  }

  .name {
    font-size: 1.0625rem;
    font-weight: 650;
    line-height: 1.15;
    letter-spacing: -0.012em;
  }

  .place {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 1.35em;
    font-size: var(--t-small);
    line-height: 1.2;
    white-space: nowrap;
  }

  @media (hover: hover) {
    label:not(.chosen):hover {
      background: var(--pale-deep);
    }
  }

  .chosen {
    background: var(--sign);
    color: var(--on-sign);
  }

  label:focus-within:has(:focus-visible) {
    outline: 3px solid var(--ink);
    outline-offset: 2px;
  }

  @container chat (min-width: 620px) {
    fieldset {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }

    label {
      padding-inline: 11px;
    }

    /* Four in a row on a small laptop: the names shrink a little rather than break in two. */
    .name {
      font-size: min(1.0625rem, 2.36cqi);
    }
  }

  @container chat (min-width: 716px) {
    label {
      padding-inline: 13px;
    }
  }
</style>

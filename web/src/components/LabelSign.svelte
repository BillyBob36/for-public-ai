<script lang="ts">
  import { content } from '../content';
  import { seconds as inSeconds } from '../lib/format';
  import { plateFor } from '../lib/plates';
  import type { Label } from '../lib/types';
  import Oval from './Oval.svelte';

  interface Props {
    /** The model that was asked. Known before anything else. */
    model: string;
    label?: Label | null;
    seconds?: number | null;
    /** The clock is still running. */
    running?: boolean;
  }

  let { model, label = null, seconds = null, running = false }: Props = $props();

  const words = content.sign;
  const spoken = $derived(label && seconds !== null && !running ? words.spoken(label, inSeconds(seconds)) : '');
  /** No public page says where this provider runs the model. Words take the place of the oval. */
  const unplaced = $derived(label !== null && !plateFor(label.country));
</script>

<div class="fit">
  <p class={['road-sign small', { unplaced }]}>
    <span class="row" aria-hidden="true">
      <span class="model">{label?.model ?? model}</span>
      {#if label}
        <span class="route">
          <span class="cell">{label.provider}</span>
          <span class={['cell', { plated: !unplaced }]}>
            <Oval country={label.country} /><span class="country">{label.countryName}</span>
          </span>
          {#if seconds !== null}<span class="cell time">{inSeconds(seconds)}</span>{/if}
        </span>
      {:else if running}
        <span class="cell soft">{words.finding}</span>
        <svg class="road" focusable="false"><line x1="0" y1="50%" x2="100%" y2="50%" /></svg>
        {#if seconds !== null}<span class="time soft">{inSeconds(seconds)}</span>{/if}
      {:else}
        <span class="cell soft">{words.provider}</span>
        <span class="cell soft">{words.country}</span>
        <span class="cell soft">{words.seconds}</span>
      {/if}
    </span>
    <span class="sr-only">{spoken}</span>
  </p>
</div>

<style>
  .fit {
    container-type: inline-size;
  }

  p {
    width: fit-content;
    max-width: 100%;
    font-size: clamp(13px, 3.2cqi, 22px);
    font-weight: 600;
    line-height: 1.2;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .row,
  .route,
  .cell {
    display: flex;
    align-items: center;
  }

  .row {
    padding: 0.72em 0.95em;
  }

  .model {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* A small square dot between two facts, drawn so that screen readers never meet it. */
  .cell::before {
    content: '';
    flex: none;
    width: 0.24em;
    height: 0.24em;
    margin-inline: 0.5em;
    background: currentColor;
  }

  .country {
    margin-left: 0.35em;
  }

  .cell:not(.plated) .country {
    margin-left: 0;
  }

  .soft {
    color: var(--on-sign-soft);
    font-weight: 500;
  }

  .route {
    flex: none;
    animation: arrive 280ms var(--ease-out);
  }

  @keyframes arrive {
    from {
      clip-path: inset(0 100% 0 0);
    }
    to {
      clip-path: inset(0 0 0 0);
    }
  }

  /* Lane dashes that keep moving until a provider is found. */
  .road {
    flex: none;
    width: 4.4em;
    height: 0.2em;
    margin-inline: 0.7em;
  }

  .road line {
    stroke: currentColor;
    stroke-width: 0.4em;
    stroke-dasharray: 0.9em 0.7em;
    animation: drive 420ms linear infinite;
  }

  @keyframes drive {
    to {
      stroke-dashoffset: -1.6em;
    }
  }

  /* Those words also need a slightly smaller size to keep one line, with room for a time over ten seconds. */
  @container (width > 480px) {
    .unplaced {
      font-size: clamp(13px, 3.05cqi, 22px);
    }
  }

  /* On a phone the sign stays on one line: the plate stands for the country, as it does on the model buttons. */
  @container (max-width: 480px) {
    p {
      font-size: clamp(12px, 4.1cqi, 16px);
    }

    .row {
      padding: 0.85em 0.8em;
    }

    .cell::before {
      margin-inline: 0.4em;
    }

    .plated .country {
      display: none;
    }

    /* Words are longer than an oval, so the model gets a line of its own. */
    .unplaced .row {
      flex-direction: column;
      align-items: start;
      row-gap: 0.25em;
    }

    .unplaced .cell:first-child::before {
      display: none;
    }
  }

  @container (max-width: 300px) {
    .row {
      flex-wrap: wrap;
    }
  }
</style>

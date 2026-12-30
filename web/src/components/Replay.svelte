<script lang="ts">
  import { content, type Replay } from '../content';
  import { longDate } from '../lib/format';
  import Sheet from './Sheet.svelte';

  let { replay }: { replay: Replay } = $props();

  const words = content.replayWords;

  let at = $state(0);
  /** The person said no: the run ends there. */
  let declined = $state(false);

  const step = $derived(replay.steps[at]);
  const changed = $derived(at === replay.steps.length - 1);
  const over = $derived(declined || changed);

  let main: HTMLButtonElement;

  function go(to: number): void {
    at = to;
    declined = false;
  }

  function decline(): void {
    declined = true;
    // This button goes away: the keyboard moves on to the one that stays.
    main.focus();
  }
</script>

<section id="switch" aria-labelledby="switch-title">
  <div class="head">
    <h2 id="switch-title">{words.title[0]}<br />{words.title[1]}</h2>
    <p><b>{words.recorded(longDate(replay.date))}</b> {replay.note}</p>
  </div>

  <fieldset style="--hops: {replay.steps.length - 1}">
    <legend class="sr-only">{words.track}</legend>
    {#each replay.steps as { name }, index (name)}
      <label class={{ passed: index < at, here: index === at }}>
        <input type="radio" name="stop" checked={index === at} onchange={() => go(index)} />
        {name}
      </label>
    {/each}
  </fieldset>

  <div class="body">
    <div class="say">
      <h3 aria-live="polite">{declined ? words.declined : step?.title}</h3>
      <div class="buttons">
        <button class="button" type="button" bind:this={main} onclick={() => go(over ? 0 : at + 1)}>
          {over ? words.restart : (step?.ask?.yes ?? words.next)}
        </button>
        {#if step?.ask && !declined}<button class="button" type="button" onclick={decline}>{step.ask.no}</button>{/if}
      </div>
    </div>

    <!-- On a wide screen all steps share one place, so the panel keeps its height from one to the next. -->
    <div class="screen" data-ui>
      <div class="stack">
        {#each replay.steps as { name, sheets }, index (name)}
          <div class={['sheets', { shown: index === at }]} inert={index !== at}>
            {#each sheets as sheet, place (place)}<Sheet {sheet} />{/each}
          </div>
        {/each}
      </div>
      <!-- The file stays in sight all along: it only changes after a yes. -->
      <div class="stack">
        {#each replay.file as sheet, index (index)}
          {const shown = $derived(index === Number(changed))}
          <div class={['sheets', { shown }]} inert={!shown}><Sheet {sheet} /></div>
        {/each}
      </div>
    </div>

    <p class="same">{replay.same}</p>
  </div>
</section>

<style>
  section {
    margin: var(--between) var(--edge) 0;
    padding: calc(var(--pad) + 8px) var(--pad);
    border-radius: var(--r-l);
    background: var(--pale);
  }

  .head p {
    max-width: 38em;
    margin-top: 0.7em;
    font-size: var(--t-lead);
    line-height: 1.35;
  }

  .head b {
    font-weight: 700;
  }

  /* The line, with one stop per step. What is behind you is green. */
  fieldset {
    display: grid;
    grid-template-columns: repeat(var(--hops), minmax(max-content, 1fr)) auto;
    min-width: 0;
    margin-top: 32px;
    padding: 0;
    border: 0;
  }

  label {
    position: relative;
    display: grid;
    align-content: start;
    justify-items: start;
    gap: 6px;
    min-height: 56px;
    font-size: 1rem;
    line-height: 1.3;
    cursor: pointer;
  }

  label:not(:last-child) {
    padding-right: 18px;
  }

  label:not(:last-child)::before {
    content: '';
    position: absolute;
    top: 9px;
    left: 12px;
    width: 100%;
    height: 6px;
    background: var(--pale-deep);
    transition: background-color 240ms var(--ease-out);
  }

  label.passed::before {
    background: var(--sign);
  }

  @media (max-width: 359px) {
    label {
      font-size: 0.875rem;
    }

    label:not(:last-child) {
      padding-right: 10px;
    }
  }

  label.here {
    font-weight: 700;
  }

  input {
    position: relative;
    appearance: none;
    width: 24px;
    height: 24px;
    margin: 0;
    border: 6px solid var(--line);
    border-radius: 50%;
    background: var(--ground);
    cursor: pointer;
    forced-color-adjust: none;
    transition:
      background-color 240ms var(--ease-out),
      border-color 240ms var(--ease-out);
  }

  .passed input,
  .here input {
    border-color: var(--sign);
  }

  .here input {
    background: var(--sign);
  }

  .body {
    display: grid;
    gap: 24px;
    margin-top: 26px;
  }

  h3 {
    min-height: 2.2em;
    font-size: var(--t-large);
    line-height: 1.1;
    letter-spacing: -0.02em;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 16px;
  }

  .screen {
    display: grid;
    gap: 28px;
    padding: 20px 18px 24px;
    border-radius: var(--r);
    background: var(--ground);
  }

  .stack {
    min-width: 0;
  }

  .sheets {
    display: grid;
    align-content: start;
    gap: 24px;
  }

  .sheets:not(.shown) {
    display: none;
  }

  .same {
    max-width: 30em;
    line-height: 1.45;
  }

  @media (min-width: 700px) {
    fieldset {
      margin-top: 44px;
    }

    label {
      font-size: var(--t-body);
    }

    .screen {
      padding: 28px;
    }
  }

  @media (min-width: 1080px) {
    section {
      padding-block: calc(var(--pad) + 12px);
    }

    .body {
      grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
      grid-template-rows: 1fr auto;
      column-gap: clamp(48px, 6vw, 104px);
      margin-top: 32px;
    }

    .screen {
      grid-area: 1 / 2 / 3;
    }

    .stack {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
    }

    .sheets {
      grid-area: 1 / 1;
    }

    .sheets:not(.shown) {
      display: grid;
      visibility: hidden;
    }

    .same {
      align-self: end;
    }
  }
</style>

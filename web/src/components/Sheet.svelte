<script lang="ts">
  import { content, type Sheet } from '../content';

  let { sheet }: { sheet: Sheet } = $props();

  const words = content.replayWords;
  const refused = $derived(sheet.kind === 'call' && sheet.refused === true);

  /** The way the tool is written in the run: names, then values, with quotes around text. */
  const written = (value: string): string => (value === 'True' ? value : `"${value}"`);
</script>

<dl>
  {#if sheet.kind === 'file'}
    <div>
      <dt>{sheet.note ? words.changed : words.unchanged}</dt>
      <dd>
        <code class="path">{#each sheet.path.match(/[^/]+\/?/g) ?? [] as part (part)}<span>{part}</span><wbr />{/each}</code>
        <div class="lines">
          {#if sheet.note}<code class="note">{sheet.note}</code>{/if}
          {#each sheet.lines as line, index (index)}<code class={{ off: sheet.note }}>{line}</code>{/each}
        </div>
      </dd>
    </div>
  {:else}
    <div>
      <dt>{words.call}</dt>
      <dd>
        <code><b>{sheet.tool}</b>(<wbr />{sheet.input.map(([name, value]) => `${name}=${written(value)}`).join(', ')})</code>
      </dd>
    </div>
    <div>
      <dt>{refused ? words.refusal : words.answer}</dt>
      <dd>
        {#if sheet.kind === 'list'}
          <ul>
            {#each sheet.output as { name, state, on } (name)}
              <li><span class={['disc', { on }]}></span><b>{name}</b>{state}</li>
            {/each}
          </ul>
        {:else}
          <samp class={{ refused }}>{sheet.output}</samp>
        {/if}
      </dd>
    </div>
  {/if}
</dl>

<style>
  dl,
  dl > div {
    display: grid;
  }

  dl {
    gap: 18px;
  }

  dl > div {
    gap: 4px;
  }

  dt {
    color: var(--muted);
    font-size: 1rem;
    line-height: 1.5;
  }

  dd {
    min-width: 0;
  }

  code {
    font-family: var(--mono);
    font-size: 1rem;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  code b {
    font-weight: 700;
  }

  samp {
    display: block;
    font-family: inherit;
    font-size: var(--t-lead);
    font-weight: 650;
    line-height: 1.3;
    letter-spacing: -0.01em;
    overflow-wrap: break-word;
  }

  /* A rule again: white, with a black rim. */
  .refused {
    margin-top: 4px;
    padding: 14px 18px 16px;
    border: 5px solid var(--ink);
    border-radius: var(--r);
  }

  li {
    display: grid;
    grid-template-columns: 18px minmax(0, 6.2em) minmax(0, 1fr);
    align-items: center;
    gap: 12px;
    padding-block: 5px;
    font-size: var(--t-lead);
    line-height: 1.3;
  }

  li b {
    font-weight: 650;
  }

  .disc {
    width: 18px;
    height: 18px;
    border: 3px solid var(--line);
    border-radius: 50%;
    forced-color-adjust: none;
  }

  .disc.on {
    border-color: var(--sign);
    background: var(--sign);
  }

  .path {
    font-weight: 600;
  }

  /* On a phone the path breaks after a slash, never inside a name. */
  .path span {
    white-space: nowrap;
  }

  .lines {
    display: grid;
    margin-top: 8px;
    padding-block: 12px;
    overflow: hidden;
    border-radius: var(--r);
    background: var(--pale);
  }

  /* The rest of a long line hangs, so it never looks like a line of its own. */
  .lines code {
    padding-inline: calc(16px + 2ch) 16px;
    text-indent: -2ch;
    white-space: pre-wrap;
  }

  .lines .note {
    margin-block: -12px 10px;
    padding-block: 10px 12px;
    background: var(--sign);
    color: var(--on-sign);
  }

  .lines .off {
    color: var(--muted);
  }

  @media (min-width: 700px) {
    dl > div {
      grid-template-columns: 7em minmax(0, 1fr);
      align-items: baseline;
      gap: 20px;
    }
  }
</style>

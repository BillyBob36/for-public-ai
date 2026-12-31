<script lang="ts">
  import { content } from '../content';
  import type { Turn } from '../lib/chat';
  import { toBlocks, type Span } from '../lib/markup';
  import { server } from '../lib/server.svelte';
  import type { Model } from '../lib/types';
  import LabelSign from './LabelSign.svelte';

  interface Props {
    turn: Turn;
    /** Only the last exchange offers a way forward. */
    last: boolean;
    clock: number;
    swissModel: Model | null;
    onRetry: () => void;
    onAskSwiss: () => void;
    onAllowAll: () => void;
  }

  let { turn, last, clock, swissModel, onRetry, onAskSwiss, onAllowAll }: Props = $props();

  const words = content.chat;
  const running = $derived(turn.status === 'waiting' || turn.status === 'answering');
  const blocks = $derived(toBlocks(turn.answer));
  /** The question in English, when it is asked in another language. */
  const asked = $derived(words.suggestions.find(({ text }) => text === turn.question)?.meaning ?? '');
  /** The recording behind this answer, for its translation and for what it leaves out. */
  const recording = $derived(
    turn.recorded ? server.config?.recorded.find(({ question, model }) => question === turn.question && model === turn.modelId) : undefined,
  );
</script>

{#snippet line(spans: Span[])}
  {#each spans as span, index (index)}{#if span.bold}<strong>{span.text}</strong>{:else}{span.text}{/if}{/each}
{/snippet}

<p class="question" lang={turn.lang}><span class="sr-only" lang="en">{words.youAsked}: </span>{turn.question}</p>
{#if asked}<p class="note asked">{asked}</p>{/if}

{#if turn.status === 'refused'}
  <div class="rule">
    <p><strong>{words.refused.title}</strong> {turn.notice?.text || words.refused.fallback(turn.modelName)}</p>
    {#if last}
      <div class="next">
        {#if swissModel}
          <button class="button" type="button" onclick={onAskSwiss}>
            {(turn.recorded ? words.recorded.playOther : words.refused.askOther)(swissModel.name)}
          </button>
        {/if}
        <button class="button quiet" type="button" onclick={onAllowAll}>{words.refused.allow}</button>
      </div>
    {/if}
  </div>
{:else}
  {#if blocks.length}
    <div class="answer" lang={turn.lang}>
      {#each blocks as block, index (index)}
        {#if block.kind === 'text'}
          <p>{@render line(block.spans)}</p>
        {:else}
          <svelte:element this={block.ordered ? 'ol' : 'ul'} class="list">
            {#each block.items as item, n (n)}<li>{@render line(item)}</li>{/each}
          </svelte:element>
        {/if}
      {/each}
    </div>
  {/if}

  {#if running || turn.label}
    <div class="sign">
      <LabelSign model={turn.modelName} label={turn.label} seconds={running ? clock : turn.seconds} {running} />
      {#if turn.recorded && turn.label}<p class="mark road-sign small">{words.recorded.mark}</p>{/if}
      {#if turn.label && !turn.label.country}<p class="note">{content.sign.unknown}</p>{/if}
    </div>
  {/if}

  {#if recording && turn.status === 'done'}
    {#if recording.english}<p class="note">{words.recorded.english} {recording.english}</p>{/if}
    {#if recording.cut}<p class="note">{words.recorded.cut}</p>{/if}
  {/if}

  {#if turn.status === 'stopped'}
    <p class="aside">{words.stopped}</p>
  {:else if turn.status === 'failed' && turn.notice}
    <p class="aside">{turn.notice.text || words.errors[turn.notice.code ?? 'provider']}</p>
    {#if last}
      <div class="next">
        {#if turn.notice.code === 'limit'}
          <a class="button" href="mailto:{content.contact.email}">{words.write}</a>
        {:else}
          <button class="button" type="button" onclick={onRetry}>{words.retry}</button>
        {/if}
      </div>
    {/if}
  {/if}
{/if}

<style>
  .question {
    font-size: var(--t-chat);
    font-weight: 650;
    line-height: 1.35;
    letter-spacing: -0.008em;
    overflow-wrap: anywhere;
  }

  .answer {
    display: grid;
    gap: 0.7em;
    margin-top: 10px;
    font-size: var(--t-chat);
    line-height: 1.5;
    overflow-wrap: break-word;
  }

  .list {
    display: grid;
    gap: 0.35em;
    padding-left: 1.3em;
  }

  ul.list {
    list-style: disc;
  }

  ol.list {
    list-style: decimal;
  }

  .sign {
    margin-top: 16px;
  }

  /* The small plate that hangs under a sign and says when it applies. */
  .mark {
    width: fit-content;
    margin-top: 3px;
    padding: 7px 14px 8px;
    font-size: var(--t-small);
    font-weight: 500;
    line-height: 1.2;
  }

  .note {
    max-width: 44em;
    margin-top: 12px;
    color: var(--muted);
    font-size: var(--t-small);
    line-height: 1.4;
  }

  .asked {
    margin-top: 4px;
  }

  .aside {
    margin-top: 14px;
    font-size: var(--t-body);
  }

  .next {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 16px;
  }

  /* White with a black rim: on the road, that is a rule. Here, the visitor set it. */
  .rule {
    position: relative;
    margin-top: 14px;
    padding: 20px 22px 22px;
    border-radius: 12px;
    background: var(--ground);
    font-size: var(--t-body);
    line-height: 1.45;
  }

  .rule::after {
    content: '';
    position: absolute;
    inset: 4px;
    border: 2px solid var(--ink);
    border-radius: 8px;
    pointer-events: none;
  }

  .rule .next {
    position: relative;
    z-index: 1;
  }
</style>

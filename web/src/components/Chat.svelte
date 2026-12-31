<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { content } from '../content';
  import { streamChat } from '../lib/api';
  import { applyChatEvent, historyFor, isOver, newTurn, stopTurn, type Turn } from '../lib/chat';
  import { longDate } from '../lib/format';
  import { hasFinePointer, prefersLessMotion } from '../lib/media';
  import { loadConfig, server } from '../lib/server.svelte';
  import type { Model } from '../lib/types';
  import { latest } from '../lib/voice.svelte';
  import Exchange from './Exchange.svelte';
  import LabelSign from './LabelSign.svelte';
  import ModelPicker from './ModelPicker.svelte';

  /** A question the visitor can ask with one press. */
  interface Offer {
    text: string;
    lang: string;
    language: string;
    meaning: string;
  }

  const words = content.chat;
  const MAX_CHARS = 2000;

  let chosen = $state(words.models[0].id);
  let swissOnly = $state(false);
  let draft = $state('');
  let turns = $state.raw<Turn[]>([]);
  let clock = $state(0);

  let thread: HTMLElement;
  /** Only there while the chat is live. */
  let field = $state<HTMLTextAreaElement | null>(null);
  /** The visitor is reading the end of the conversation, so new words may scroll it. */
  let pinned = true;
  let nextId = 1;
  let current: { stop: () => void } | null = null;

  const live = $derived(server.config?.live ?? false);
  const recorded = $derived(server.config?.recorded ?? []);
  const models = $derived<readonly Model[]>(server.config?.models.length ? server.config.models : words.models);
  const model = $derived(models.find(({ id }) => id === chosen) ?? models[0] ?? words.models[0]);
  const swissModel = $derived(models.find(({ swiss }) => swiss) ?? null);
  const left = $derived(live ? (server.config?.limits.left ?? null) : null);
  const active = $derived(turns.find(({ status }) => !isOver(status)) ?? null);

  const offers = $derived.by((): Offer[] => {
    if (!server.config) return [];
    if (!live) {
      return recorded
        .filter((item) => item.model === model.id)
        .map(({ question, lang }) => {
          const known = words.suggestions.find(({ text }) => text === question);
          return { text: question, lang, language: known?.language ?? '', meaning: known?.meaning ?? '' };
        });
    }
    const first = words.suggestions.find(({ match }) => model.id.toLowerCase().includes(match));
    return first && !active && !turns.some(({ question }) => question === first.text) ? [first] : [];
  });

  onMount(() => {
    void loadConfig();
    return () => current?.stop();
  });

  $effect(() => {
    void turns;
    if (pinned) thread.scrollTop = thread.scrollHeight;
  });

  $effect(() => {
    const heard = ({ status, answer }: Turn): boolean => (status === 'done' || status === 'stopped') && answer !== '';
    latest.answer = turns.findLast(heard)?.answer ?? '';
  });

  $effect(() => {
    void draft;
    if (!field) return;
    field.style.height = 'auto';
    field.style.height = `${field.scrollHeight}px`;
  });

  function change(id: number, update: (turn: Turn) => Turn): void {
    turns = turns.map((turn) => (turn.id === id ? update(turn) : turn));
  }

  const isFor = (turn: Turn, question: string, modelId: string): boolean =>
    turn.question === question && turn.modelId === modelId;

  async function ask(question: string, lang: string | null, target: Model = model): Promise<void> {
    const text = question.trim();
    if (!text || (live && active)) return;
    current?.stop();

    // A recording stands alone, and playing it twice shows it once. A live question carries what came before it.
    const playing = !live;
    const turn = newTurn(nextId++, text, lang, target, swissOnly, playing);
    const before = playing ? turns.filter((old) => !isFor(old, text, target.id)) : turns;
    const messages = historyFor(playing ? [] : before, text);

    const connection = new AbortController();
    const started = performance.now();
    const elapsed = (): number => (performance.now() - started) / 1000;
    const timer = setInterval(() => (clock = elapsed()), 100);
    const mine = {
      stop(): void {
        connection.abort();
        clearInterval(timer);
        change(turn.id, (now) => stopTurn(now, elapsed()));
      },
    };
    current = mine;
    pinned = true;
    clock = 0;
    turns = [...before, turn];
    void show(turn.id);

    for await (const event of streamChat({ model: target.id, messages, swissOnly }, connection.signal)) {
      change(turn.id, (now) => applyChatEvent(now, event));
    }
    clearInterval(timer);
    if (current !== mine) return;
    current = null;
    if (live) void loadConfig();
  }

  /** Keeps the keyboard focus somewhere useful and, when the page itself scrolls, brings the question up. */
  async function show(id: number): Promise<void> {
    await tick();
    const exchange = document.getElementById(`exchange-${id}`);
    if (!exchange) return;
    const lost = document.activeElement === document.body;
    if (live) (hasFinePointer() && field ? field : exchange).focus({ preventScroll: true });
    else if (lost) exchange.focus({ preventScroll: true });
    if (thread.scrollHeight > thread.clientHeight + 1) return;
    const { top, bottom } = exchange.getBoundingClientRect();
    if (top >= 0 && bottom < window.innerHeight * 0.7) return;
    exchange.scrollIntoView({ block: 'start', behavior: prefersLessMotion() ? 'auto' : 'smooth' });
  }

  const isPlaying = (offer: Offer): boolean => !live && active !== null && isFor(active, offer.text, model.id);

  function verb(offer: Offer): string {
    if (live) return words.askThis;
    if (isPlaying(offer)) return words.stop;
    const heard = turns.some((turn) => isFor(turn, offer.text, model.id) && turn.answer !== '');
    return heard ? words.recorded.again : words.recorded.play;
  }

  function press(offer: Offer): void {
    if (isPlaying(offer)) current?.stop();
    else void ask(offer.text, offer.lang);
  }

  function send(): void {
    if (active || !draft.trim()) return field?.focus();
    const question = draft;
    draft = '';
    void ask(question, null);
  }

  function onKey(event: KeyboardEvent): void {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    send();
  }

  const askedOf = (turn: Turn): Model => models.find(({ id }) => id === turn.modelId) ?? model;

  function retry(turn: Turn): void {
    turns = turns.filter(({ id }) => id !== turn.id);
    void ask(turn.question, turn.lang, askedOf(turn));
  }

  function askSwiss(turn: Turn): void {
    if (!swissModel) return;
    chosen = swissModel.id;
    const own = recorded.find((item) => item.model === swissModel.id);
    const { question, lang } = live ? turn : (own ?? turn);
    void ask(question, lang, swissModel);
  }

  function allowAll(turn: Turn): void {
    swissOnly = false;
    void ask(turn.question, turn.lang, askedOf(turn));
  }
</script>

<section id="chat" aria-label={words.title} data-ui>
  <div class="box">
    <ModelPicker {models} bind:chosen {swissOnly} />

    <!-- svelte-ignore a11y_no_noninteractive_tabindex (a scrolling area must be reachable with the keyboard) -->
    <div
      class="thread"
      role="log"
      aria-label={words.thread}
      aria-live="polite"
      aria-busy={active !== null}
      tabindex="0"
      bind:this={thread}
      onscroll={() => (pinned = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 48)}
    >
      {#each turns as turn, index (turn.id)}
        <article id="exchange-{turn.id}" tabindex="-1">
          <Exchange
            {turn}
            last={index === turns.length - 1}
            {clock}
            {swissModel}
            onRetry={() => retry(turn)}
            onAskSwiss={() => askSwiss(turn)}
            onAllowAll={() => allowAll(turn)}
          />
        </article>
      {:else}
        <div class="start">
          <p class="promise">{words.promise}</p>
          <LabelSign model={model.name} />
        </div>
      {/each}
    </div>

    <div class="write">
      {#each offers as offer (offer.text)}
        <button class="suggestion" type="button" onclick={() => press(offer)}>
          <span class="words">
            {#if offer.meaning}
              <span>{offer.meaning}</span>
              <span class="meaning">{words.askedIn(offer.language)} <span lang={offer.lang}>{offer.text}</span></span>
            {:else}
              <span lang={offer.lang}>{offer.text}</span>
            {/if}
          </span>
          <span class="button">{verb(offer)}</span>
        </button>
      {/each}

      {#if live}
        <form
          onsubmit={(event) => {
            event.preventDefault();
            if (active) current?.stop();
            else send();
          }}
        >
          <label class="sr-only" for="question">{words.placeholder(model.name)}</label>
          <textarea
            id="question"
            rows="1"
            maxlength={MAX_CHARS}
            enterkeyhint="send"
            autocomplete="off"
            placeholder={words.placeholder(model.name)}
            bind:value={draft}
            bind:this={field}
            onkeydown={onKey}
          ></textarea>
          <button class={['button', { quiet: !active && !draft.trim() }]} type="submit">
            {active ? words.stop : words.send}
          </button>
        </form>
      {:else if recorded[0]}
        <p class="note">{words.recorded.note(longDate(recorded[0].date))}</p>
      {/if}

      <div class="foot">
        <label class="switch">
          <input type="checkbox" role="switch" bind:checked={swissOnly} />
          <span class="track" aria-hidden="true"></span>
          {words.swissOnly}
        </label>
        {#if server.offline}
          <p>{words.offline} <button class="link" type="button" onclick={loadConfig}>{words.retry}</button></p>
        {:else if left !== null}
          <p>{words.left(left)}</p>
        {/if}
      </div>
    </div>
  </div>
</section>

<style>
  section {
    --t-chat: 1.0625rem;
    container: chat / inline-size;
    min-width: 0;
    min-height: 0;
  }

  .box {
    display: grid;
    grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr);
    gap: 20px;
    height: 100%;
    padding: 12px;
    border-radius: var(--r-l);
    background: var(--pale);
  }

  .thread {
    display: flex;
    flex-direction: column;
    gap: 32px;
    min-height: 0;
    padding-inline: 4px;
  }

  article {
    outline: none;
    scroll-margin-top: 16px;
  }

  .start {
    display: grid;
    gap: 14px;
    margin-block: auto;
  }

  .promise {
    max-width: 14em;
    font-size: clamp(1.5rem, 6.1cqi, 2.75rem);
    font-weight: 650;
    line-height: 1.1;
    letter-spacing: -0.02em;
  }

  /* Holds its place until the server has said whether the chat is live. */
  .write {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: end;
    gap: 8px;
    min-height: 190px;
  }

  .suggestion {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 14px 12px 14px 16px;
    border: 0;
    border-radius: var(--r);
    background: var(--ground);
    text-align: left;
  }

  .words {
    display: grid;
    gap: 3px;
    font-size: var(--t-chat);
    font-weight: 600;
    line-height: 1.3;
  }

  .meaning {
    color: var(--muted);
    font-size: var(--t-small);
    font-weight: 400;
  }

  .suggestion .button {
    flex: none;
  }

  @media (hover: hover) {
    .suggestion:hover .button {
      background: var(--ink-lifted);
    }
  }

  .note {
    margin-top: 6px;
    padding-inline: 4px;
    color: var(--muted);
    font-size: 1rem;
    line-height: 1.4;
  }

  form {
    display: flex;
    align-items: end;
    gap: 6px;
    padding: 6px;
    border-radius: var(--r);
    background: var(--ground);
    outline: 1.5px solid var(--line);
    outline-offset: -1.5px;
  }

  form:focus-within {
    outline: 2.5px solid var(--ink);
    outline-offset: -2.5px;
  }

  textarea {
    flex: 1;
    min-width: 0;
    min-height: 48px;
    max-height: 168px;
    padding: 11px 10px;
    border: 0;
    outline: none;
    background: none;
    font-size: var(--t-chat);
    line-height: 1.5;
    resize: none;
  }

  textarea::placeholder {
    overflow: hidden;
    color: var(--muted);
    opacity: 1;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  form .button {
    border-radius: 5px;
  }

  .foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    column-gap: 20px;
    padding-inline: 4px;
    font-size: var(--t-small);
    line-height: 1.3;
  }

  .switch {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    font-size: 1rem;
    font-weight: 600;
    cursor: pointer;
  }

  .switch input {
    position: absolute;
    width: 46px;
    height: 28px;
    opacity: 0;
    cursor: pointer;
  }

  .track {
    position: relative;
    flex: none;
    width: 46px;
    height: 28px;
    border-radius: 14px;
    background: var(--line);
    transition: background-color 180ms ease;
    forced-color-adjust: none;
  }

  .track::after {
    content: '';
    position: absolute;
    top: 3px;
    left: 3px;
    width: 22px;
    height: 22px;
    border-radius: 11px;
    background: var(--ground);
    transition: transform 180ms var(--ease-out);
  }

  input:checked + .track {
    background: var(--ink);
  }

  input:checked + .track::after {
    transform: translateX(18px);
  }

  input:focus-visible + .track {
    outline: 3px solid var(--ink);
    outline-offset: 3px;
  }

  .link {
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 0.18em;
  }

  @container chat (min-width: 520px) {
    .box {
      --t-chat: 1.1875rem;
      padding: 16px;
    }

    .start {
      gap: 22px;
    }
  }

  @media (min-width: 1080px) {
    .thread {
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      scrollbar-color: var(--line) transparent;
    }
  }
</style>

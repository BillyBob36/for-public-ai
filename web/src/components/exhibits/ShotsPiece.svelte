<script lang="ts">
  import type { Exhibit } from '../../content';

  let { exhibit }: { exhibit: Extract<Exhibit, { kind: 'shots' }> } = $props();

  let dialog: HTMLDialogElement;
  /** The page in the large view. Changing it keeps the place on the page, so the two can be compared. */
  let at = $state(0);
  const shown = $derived(exhibit.shots[at] ?? exhibit.shots[0]);

  function open(index: number): void {
    at = index;
    dialog.showModal();
  }

  /** A click beside the large view closes it, like Escape and the button. */
  function closeOutside(node: HTMLElement): () => void {
    const onClick = (event: MouseEvent): void => {
      if (event.target === node) dialog.close();
    };
    node.addEventListener('click', onClick);
    return () => node.removeEventListener('click', onClick);
  }
</script>

<div class="pair">
  {#each exhibit.shots as shot, index (shot.name)}
    <figure>
      <div class="frame">
        <img src={shot.phone.src} alt={shot.alt} width={shot.phone.width} height={shot.phone.height} loading="lazy" />
        <button class="button quiet" type="button" onclick={() => open(index)}>
          {exhibit.open}<span class="sr-only">: {shot.name}</span>
        </button>
      </div>
      <figcaption>{shot.caption}</figcaption>
    </figure>
  {/each}
</div>

<dialog bind:this={dialog} aria-label={shown.caption} {@attach closeOutside}>
  <div class="bar">
    <div class="choice" role="group" aria-label={exhibit.choose}>
      {#each exhibit.shots as { name }, index (name)}
        <button type="button" aria-pressed={at === index} onclick={() => (at = index)}>{name}</button>
      {/each}
    </div>
    <button class="button quiet" type="button" onclick={() => dialog.close()}>{exhibit.close}</button>
  </div>
  <picture>
    <source media="(min-width: 700px)" srcset={shown.wide.src} width={shown.wide.width} height={shown.wide.height} />
    <img src={shown.phone.src} alt={shown.alt} width={shown.phone.width} height={shown.phone.height} loading="lazy" />
  </picture>
</dialog>

<style>
  .pair {
    display: grid;
    gap: 32px;
  }

  figure {
    container-type: inline-size;
    display: grid;
    align-content: start;
    gap: 12px;
  }

  /* The whole picture can be pressed, not only the words on it. */
  .frame {
    position: relative;
    display: grid;
    overflow: hidden;
    border-radius: var(--r-l);
    background: var(--pale-deep);
  }

  .frame > * {
    grid-area: 1 / 1;
  }

  /* On a phone the header of the page is cut off: what changed is right below it. */
  .frame img {
    width: 100%;
    height: auto;
    aspect-ratio: 390 / 440;
    padding: 8px;
    border-radius: 16px;
    object-fit: cover;
    object-position: 0 -32cqi;
  }

  .frame button {
    align-self: end;
    justify-self: end;
    margin: 16px;
  }

  .frame button::after {
    content: '';
    position: absolute;
    inset: 0;
  }

  figcaption {
    font-weight: 600;
    line-height: 1.35;
  }

  dialog {
    width: min(1120px, 100vw - 16px);
    max-width: none;
    max-height: calc(100dvh - 16px);
    margin: auto;
    padding: 0;
    overflow: auto;
    overscroll-behavior: contain;
    border: 0;
    border-radius: var(--r-l);
    background: var(--ground);
    color: var(--ink);
  }

  dialog::backdrop {
    background: rgb(17 22 20 / 0.72);
  }

  .bar {
    position: sticky;
    top: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 8px;
    background: var(--ground);
  }

  .choice {
    display: flex;
    gap: 4px;
  }

  .choice button {
    min-height: 48px;
    padding: 10px 20px;
    border: 0;
    border-radius: var(--r);
    background: var(--pale);
    font-weight: 600;
    line-height: 1.2;
    transition: background-color 180ms ease;
  }

  .choice [aria-pressed='true'] {
    background: var(--ink);
    color: var(--ground);
  }

  @media (hover: hover) {
    .choice [aria-pressed='false']:hover {
      background: var(--pale-deep);
    }
  }

  dialog img {
    display: block;
    width: 100%;
    height: auto;
  }

  @media (min-width: 700px) {
    .pair {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 20px;
    }

    .frame img {
      aspect-ratio: 390 / 575;
      object-position: top;
    }

    dialog {
      width: min(1120px, 100vw - 48px);
      max-height: calc(100dvh - 48px);
    }

    .bar {
      padding: 12px;
    }
  }
</style>

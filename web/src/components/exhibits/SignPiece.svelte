<script lang="ts">
  import type { Exhibit } from '../../content';
  import Oval from '../Oval.svelte';

  let { exhibit }: { exhibit: Extract<Exhibit, { kind: 'sign' }> } = $props();

  const label = $derived(exhibit.label);
  const shot = $derived(exhibit.shot);
</script>

<div class="piece">
  <dl class="road-sign" data-ui>
    <div>
      <dt>{exhibit.parts[0]}</dt>
      <dd>{label.model}</dd>
    </div>
    <div>
      <dt>{exhibit.parts[1]}</dt>
      <dd>{label.provider}</dd>
    </div>
    <div>
      <dt>{exhibit.parts[2]}</dt>
      <dd><Oval country={label.country} /> {label.countryName}</dd>
    </div>
  </dl>

  {#if shot}
    <!-- One capture, shown as two pieces: its two answers, without the empty screen between them. -->
    <figure>
      <img src={shot.src} alt={shot.alt} width={shot.width} height={shot.height} loading="lazy" />
      <img src={shot.src} alt="" width={shot.width} height={shot.height} loading="lazy" />
      <figcaption>{shot.caption}</figcaption>
    </figure>
  {/if}
</div>

<style>
  .piece {
    display: grid;
    gap: 20px;
  }

  dl {
    display: grid;
    gap: 18px;
    padding: 28px var(--pad) 30px;
  }

  dl div {
    display: flex;
    flex-direction: column-reverse;
    gap: 3px;
  }

  dd {
    font-size: var(--t-large);
    font-weight: 700;
    line-height: 1.1;
    letter-spacing: -0.015em;
  }

  dt {
    color: var(--on-sign-soft);
    line-height: 1.3;
  }

  figure {
    display: grid;
    gap: 6px;
  }

  img {
    width: 100%;
    max-width: 452px;
    height: auto;
    aspect-ratio: 452 / 106;
    border-radius: var(--r);
    object-fit: cover;
    object-position: top;
  }

  img + img {
    object-position: bottom;
  }

  figcaption {
    max-width: 26em;
    margin-top: 6px;
    font-size: 1rem;
    line-height: 1.4;
  }

  @media (min-width: 700px) {
    dl {
      gap: 14px;
      padding: calc(var(--pad) + 2px) var(--pad);
    }

    dl div {
      display: grid;
      grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
      align-items: baseline;
      gap: 24px;
    }

    dt {
      order: 2;
    }

    figure {
      grid-template-columns: minmax(0, 452px) minmax(11em, 1fr);
      column-gap: 24px;
    }

    figcaption {
      grid-area: 1 / 2 / 3;
      align-self: end;
      margin: 0;
    }
  }
</style>

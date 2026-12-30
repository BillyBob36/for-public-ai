<script lang="ts">
  import type { Exhibit } from '../../content';

  let { exhibit }: { exhibit: Extract<Exhibit, { kind: 'figure' }> } = $props();
</script>

<div>
  <p><b>{exhibit.figure}</b> {exhibit.text}</p>
  <a class="button quiet" href={exhibit.link.href}>{exhibit.link.label}</a>
</div>

<style>
  div {
    display: grid;
    justify-items: start;
    gap: 20px;
  }

  p {
    max-width: 24em;
    font-size: var(--t-lead);
    line-height: 1.3;
  }

  b {
    display: block;
    margin: 0.06em 0 0.14em -0.05em;
    font-size: var(--t-figure);
    font-weight: 750;
    line-height: 0.9;
    letter-spacing: -0.045em;
    white-space: nowrap;
  }
</style>

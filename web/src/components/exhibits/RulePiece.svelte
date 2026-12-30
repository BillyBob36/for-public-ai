<script lang="ts">
  import { content, type Exhibit } from '../../content';

  let { exhibit }: { exhibit: Extract<Exhibit, { kind: 'rule' }> } = $props();
</script>

<div class="road-sign">
  <p class="title">{exhibit.title}</p>
  <p>{exhibit.text}</p>
  {#if content.replay}<a class="button" href={exhibit.link.href}>{exhibit.link.label}</a>{/if}
</div>

<style>
  /* A rule, not information: white, with a black rim. */
  .road-sign {
    --focus: var(--ink);
    display: grid;
    justify-items: start;
    gap: 10px;
    padding: calc(var(--pad) + 10px) calc(var(--pad) + 6px);
    background: var(--ground);
    color: var(--ink);
  }

  .road-sign::after {
    inset: 0;
    border-color: var(--ink);
    border-radius: var(--corner);
    border-width: 5px;
  }

  p {
    max-width: 30em;
    font-size: var(--t-lead);
    line-height: 1.35;
  }

  .title {
    font-size: var(--t-large);
    font-weight: 700;
    line-height: 1.1;
    letter-spacing: -0.015em;
  }

  .button {
    margin-top: 10px;
  }
</style>

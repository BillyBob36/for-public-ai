<script lang="ts">
  import type { Exhibit } from '../../content';

  let { exhibit }: { exhibit: Extract<Exhibit, { kind: 'code' }> } = $props();
</script>

<div class="piece">
  <dl data-ui>
    <div>
      <dt>{exhibit.before.title}</dt>
      <dd><code>{exhibit.before.code}</code></dd>
    </div>
    <div class="good">
      <dt>{exhibit.after.title}</dt>
      <dd><code>{exhibit.after.code}</code></dd>
    </div>
  </dl>
  <p><b>{exhibit.figure}</b> {exhibit.text}</p>
</div>

<style>
  .piece {
    display: grid;
    gap: 24px;
  }

  dl {
    overflow: hidden;
    border-radius: var(--r-l);
  }

  dl div {
    padding: 18px var(--pad) 20px;
    background: var(--pale);
  }

  dl .good {
    background: var(--sign);
    color: var(--on-sign);
  }

  dt {
    font-weight: 600;
  }

  code {
    display: block;
    margin-top: 6px;
    font-family: var(--mono);
    font-size: 1rem;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  p {
    max-width: 34em;
    line-height: 1.45;
  }

  b {
    display: block;
    margin-bottom: 0.15em;
    font-size: var(--t-title);
    font-weight: 750;
    line-height: 1;
    letter-spacing: -0.035em;
  }

  @media (min-width: 700px) {
    p {
      display: flex;
      align-items: center;
      gap: 28px;
    }

    b {
      flex: none;
      margin: 0;
    }
  }
</style>

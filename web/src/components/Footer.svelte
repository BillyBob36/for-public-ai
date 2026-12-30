<script lang="ts">
  import { content } from '../content';
  import { server } from '../lib/server.svelte';

  const words = content.footer;
  const { email, github } = content.contact;
</script>

<footer id="contact">
  <h2>{words.title}</h2>
  <a class="email" href="mailto:{email}">{email}</a>
  <div class="rest">
    <a class="github" href={github.href}>{github.label}</a>
    <div class="small">
      {#if server.config}<p>{server.config.live ? words.privacy.live : words.privacy.recorded}</p>{/if}
      <p>{words.notice}</p>
      <p>{words.colophon}</p>
    </div>
  </div>
</footer>

<style>
  /* Black is what you can press, and this is the one thing to press at the end. */
  footer {
    --focus: var(--ground);
    container-type: inline-size;
    margin: var(--between) var(--edge) var(--edge);
    padding: calc(var(--pad) + 12px) var(--pad) var(--pad);
    border-radius: var(--r-l);
    background: var(--ink);
    color: var(--ground);
  }

  .email {
    display: block;
    width: fit-content;
    margin: 0.55em 0 0 -0.04em;
    font-size: 7.25cqi;
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: -0.035em;
    white-space: nowrap;
    text-decoration-thickness: 0.055em;
    text-underline-offset: 0.14em;
    transition: text-decoration-color 180ms ease;
  }

  @media (hover: hover) {
    .email:hover {
      text-decoration-color: transparent;
    }
  }

  .rest {
    display: grid;
    gap: 40px;
    margin-top: 28px;
  }

  .github {
    display: flex;
    align-items: center;
    width: fit-content;
    min-height: 44px;
    font-size: var(--t-lead);
    font-weight: 600;
  }

  .small {
    display: grid;
    gap: 8px;
    max-width: 34em;
    font-size: 1rem;
    line-height: 1.45;
  }

  @media (min-width: 700px) {
    .rest {
      grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
      align-items: end;
      gap: 48px;
      margin-top: clamp(48px, 7vw, 112px);
    }
  }
</style>

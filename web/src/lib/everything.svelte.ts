import { tick } from 'svelte';

/** The long part of the page. It stays folded until somebody asks for it. */
export const everything = $state({ open: false });

/** Unfolds it when the address names something inside, then goes there. */
export async function follow(hash: string): Promise<void> {
  const id = hash.slice(1);
  if (!id || (id !== 'everything' && document.getElementById(id))) return;
  everything.open = true;
  await tick();
  const target = document.getElementById(id);
  if (!target) return;
  target.scrollIntoView();
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
}

const matches = (query: string): boolean => window.matchMedia(query).matches;

export const prefersLessMotion = (): boolean => matches('(prefers-reduced-motion: reduce)');

/** A mouse or a trackpad: putting the focus in a text field will not raise a keyboard over the page. */
export const hasFinePointer = (): boolean => matches('(hover: hover) and (pointer: fine)');

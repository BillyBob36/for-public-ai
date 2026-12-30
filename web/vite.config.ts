import { svelte } from '@sveltejs/vite-plugin-svelte';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { mockApi } from './mock/plugin';
import { content } from './src/content';

const escapeHtml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The few words that live in index.html also come from src/content.ts. */
function wordsInHtml(): Plugin {
  return {
    name: 'words-in-html',
    transformIndexHtml(html) {
      return html
        .replaceAll('%TITLE%', escapeHtml(content.page.title))
        .replaceAll('%DESCRIPTION%', escapeHtml(content.page.description))
        .replaceAll('%NOSCRIPT%', escapeHtml(content.page.noscript));
    },
  };
}

export default defineConfig({
  plugins: [svelte(), wordsInHtml(), mockApi()],
  build: { target: 'es2022', assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});

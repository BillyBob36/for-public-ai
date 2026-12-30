import { fetchConfig } from './api';
import type { Config } from './types';

/** The last answer of /api/config. The chat and the router test both read it. */
export const server = $state<{ config: Config | null; offline: boolean }>({ config: null, offline: false });

export async function loadConfig(): Promise<void> {
  try {
    server.config = await fetchConfig();
    server.offline = false;
  } catch {
    server.offline = true;
  }
}

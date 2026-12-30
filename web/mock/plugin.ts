import type { Connect, Plugin } from 'vite';
import { createApi } from './api';

// The same policy as the real server, so that anything it would block already fails here.
const POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

/**
  Answers /api/* while developing and previewing.
  MOCK_LIVE=1 opens the free chat. MOCK_LIMIT=2 makes the hourly limit easy to reach.
*/
export function mockApi(): Plugin {
  const answer = createApi({ limit: Number(process.env.MOCK_LIMIT ?? 12), live: process.env.MOCK_LIVE === '1' });
  const api: Connect.NextHandleFunction = (req, res, next) => {
    answer(req, res).then((done) => {
      if (!done) next();
    }, next);
  };
  return {
    name: 'mock-api',
    configureServer(server) {
      server.middlewares.use(api);
    },
    configurePreviewServer(server) {
      server.middlewares.use((_req, res, next) => {
        res.setHeader('content-security-policy', POLICY);
        next();
      });
      server.middlewares.use(api);
    },
  };
}
